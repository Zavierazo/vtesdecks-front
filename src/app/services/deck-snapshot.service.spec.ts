import { TestBed } from '@angular/core/testing'
import { ApiCrypt, ApiLibrary } from '@models'
import { CryptQuery } from '@state/crypt/crypt.query'
import { CryptService } from '@state/crypt/crypt.service'
import { LibraryQuery } from '@state/library/library.query'
import { LibraryService } from '@state/library/library.service'
import { firstValueFrom, of, Subject, throwError } from 'rxjs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { encodeSnapshot } from '../utils/deck-snapshot'
import { DeckSnapshotService } from './deck-snapshot.service'

describe('DeckSnapshotService', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    TestBed.resetTestingModule()
  })
  function setup(fail = false, empty = false) {
    const crypt = [{ id: 200001, capacity: 5, type: 'Vampire' }] as ApiCrypt[]
    const library = [
      { id: 100001, type: 'Master', trifle: true },
    ] as ApiLibrary[]
    const ready = new Subject<ApiCrypt[]>()
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CryptQuery,
          useValue: {
            getAll: () => (fail || empty ? [] : crypt),
            getDisciplines: () => [],
          },
        },
        {
          provide: LibraryQuery,
          useValue: {
            getAll: () => (fail ? [] : library),
            getDisciplines: () => [],
            getClans: () => [],
          },
        },
        {
          provide: CryptService,
          useValue: {
            getCryptCards: () =>
              fail
                ? throwError(() => new Error('offline'))
                : empty
                  ? of([])
                  : ready,
          },
        },
        {
          provide: LibraryService,
          useValue: { getLibraryCards: () => of(library) },
        },
      ],
    })
    return { service: TestBed.inject(DeckSnapshotService), ready, crypt }
  }

  it('waits for catalogs and omits zero quantities, including unknown cards', async () => {
    const { service, ready, crypt } = setup()
    const link =
      '/deck/snapshot?name=Frozen#200001=3;100001=0;299999=2;299998=0'
    let completed = false
    const result = firstValueFrom(service.load(link)).then((value) => {
      completed = true
      return value
    })
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(completed).toBe(false)
    ready.next(crypt)
    const { deck, unknown, snapshot } = await result
    expect(deck).toMatchObject({
      id: '',
      owner: false,
      published: false,
      name: 'Frozen',
      stats: { crypt: 5, library: 0, masterTrifle: 0 },
    })
    expect(deck.library).toEqual([])
    expect(unknown).toEqual([{ id: 299999, number: 2, type: undefined }])
    expect(snapshot.cards).toEqual([
      [200001, 3],
      [299999, 2],
    ])
  })

  it('reports an unavailable catalog when offline services return an empty array', async () => {
    const { service } = setup(false, true)
    await expect(
      firstValueFrom(service.load('/deck/snapshot#200001=1')),
    ).rejects.toThrow('catalog_error')
  })

  it('distinguishes catalog failures from invalid links', async () => {
    const { service } = setup(true)
    const fragment = await encodeSnapshot({
      name: '',
      author: '',
      description: '',
      cards: [],
    })
    await expect(firstValueFrom(service.load(fragment))).rejects.toThrow(
      'catalog_error',
    )
    await expect(
      firstValueFrom(service.load('/deck/snapshot#v1=AAAA')),
    ).rejects.toThrow('Invalid snapshot link')
  })
})
