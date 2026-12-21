import { describe, expect, it } from 'vitest'
import { DeckSnapshot } from '../models/deck-snapshot'
import {
  decodeSnapshot,
  encodeSnapshot,
  SNAPSHOT_MAX_BYTES,
  SNAPSHOT_MAX_URL,
  validateSnapshot,
} from './deck-snapshot'

describe('deck snapshot codec', () => {
  const snapshot: DeckSnapshot = {
    name: 'Séraph 🦇',
    author: '作者',
    description: '**Hola**\n\nDescripción & #?=\n',
    cards: [
      [200348, 3],
      [100006, 4],
    ],
  }

  it('preserves Unicode and Markdown when a link preview drops the fragment', () => {
    const data = {
      ...snapshot,
      description: snapshot.description.slice(0, 100),
    }
    const url = new URL(encodeSnapshot(data), 'https://vtesdecks.com')
    expect(url.searchParams.get('cards')).toBe('200348=3;100006=4')
    // Sharing services can re-encode the query when building the preview link.
    expect(decodeSnapshot(`${url.pathname}?${url.searchParams}`)).toEqual(data)
  })

  it('preserves long snapshots using the fragment when the full query exceeds the HTTP URL limit', () => {
    const data = {
      ...snapshot,
      description: 'x'.repeat(16000),
      cards: Array.from({ length: 60 }, (_, i): [number, number] => [
        200000 + i,
        1,
      ]),
    }
    const url = new URL(encodeSnapshot(data), 'https://vtesdecks.com')
    expect(url.searchParams.has('cards')).toBe(false)
    expect(url.hash).toContain('200000=1;200001=1')
    expect(decodeSnapshot(url.href)).toEqual(data)
  })

  it('accounts for search-parameter re-encoding by preview services near the HTTP limit', () => {
    const data = {
      ...snapshot,
      name: '',
      author: '',
      description: 'x'.repeat(15900),
      cards: Array.from({ length: 42 }, (_, i): [number, number] => [
        200000 + i,
        1,
      ]),
    }
    const url = new URL(encodeSnapshot(data), 'https://vtesdecks.com')
    const rawQuery =
      url.origin + url.pathname + url.search + '&cards=' + url.hash.slice(1)
    url.searchParams.set('cards', url.hash.slice(1))
    expect(rawQuery.length).toBeLessThan(16 * 1024)
    expect((url.origin + url.pathname + url.search).length).toBeGreaterThan(
      16 * 1024,
    )
    expect(decodeSnapshot(rawQuery)).toEqual(data)
  })

  it.each(['#', '&cards='])(
    'omits zero quantities when reading %s links',
    (separator) => {
      expect(
        decodeSnapshot(
          `/deck/snapshot?name=Birds&author=oraclekid${separator}200348=3;201062=0`,
        ),
      ).toEqual({
        name: 'Birds',
        author: 'oraclekid',
        description: '',
        cards: [[200348, 3]],
      })
    },
  )

  it('copies only allowed fields and remains independent of the source', async () => {
    const source = {
      ...snapshot,
      cards: [[200348, 3]] as [number, number][],
      id: 'private-id',
      user: { token: 'secret' },
    }
    const encoded = await encodeSnapshot(source)
    source.cards[0][1] = 9
    source.description = 'Changed'
    const decoded = await decodeSnapshot(encoded)
    expect(decoded.cards).toEqual([[200348, 3]])
    expect(decoded.description).toBe(snapshot.description)
    expect(Object.keys(decoded).sort()).toEqual([
      'author',
      'cards',
      'description',
      'name',
    ])
  })

  it.each([
    [[200348, -1]],
    [[200348, 1.5]],
    [[200348, '3']],
    [[0, 1]],
    [[200348.2, 1]],
    [
      [200348, 1],
      [200348, 2],
    ],
    [[200348, 1001]],
    [[200348, 1, 2]],
  ])('rejects invalid card pairs %j', (...cards) => {
    expect(() => validateSnapshot({ ...snapshot, cards })).toThrow()
  })

  it.each([
    'v1=AAAA',
    'v2=AAAA',
    '1=-1',
    '1=1.5',
    '1=2;1=3',
    '0=1',
    '1=1001',
    '1=2;',
    '1=2=3',
    '1=NaN',
    '9007199254740992=1',
  ])('rejects malformed card pairs in either URL format: %s', (cards) => {
    expect(() => decodeSnapshot(`/deck/snapshot#${cards}`)).toThrow()
    expect(() => decodeSnapshot(`/deck/snapshot?cards=${cards}`)).toThrow()
  })
  it('supports empty decks and missing metadata', () => {
    const empty = { name: '', author: '', description: '', cards: [] }
    expect(decodeSnapshot('/deck/snapshot')).toEqual(empty)
    expect(encodeSnapshot(empty)).toBe(
      '/deck/snapshot?name=&author=&description=&cards=',
    )
    expect(decodeSnapshot(encodeSnapshot(empty))).toEqual(empty)
  })
  it('preserves reserved characters without double decoding', () => {
    const data = {
      ...snapshot,
      name: 'Deck ) name',
      description: '& # + % = %20\n\n[Link](https://example.com)',
    }
    const link = encodeSnapshot(data)
    expect(link).not.toMatch(/[()]/)
    expect(decodeSnapshot(link)).toEqual(data)
  })

  it('can share names or descriptions containing a stray surrogate', () => {
    const data = { ...snapshot, description: 'a\uD800z' }
    expect(decodeSnapshot(encodeSnapshot(data)).description).toBe('a\uFFFDz')
  })

  it.each(['x'.repeat(17000), '😀'.repeat(1400)])(
    'rejects metadata that exceeds the HTTP URL limit on its own',
    (description) => {
      expect(() => encodeSnapshot({ ...snapshot, description })).toThrow(
        'Snapshot too large',
      )
    },
  )

  it('accepts shared links with spaces encoded as percent escapes', () => {
    expect(
      decodeSnapshot('/deck/snapshot?name=Birds%20Deck&cards=201545=3'),
    ).toEqual({
      name: 'Birds Deck',
      author: '',
      description: '',
      cards: [[201545, 3]],
    })
  })
  it('rejects oversized URLs and decoded payloads without truncation', () => {
    expect(() =>
      encodeSnapshot({
        ...snapshot,
        description: 'x'.repeat(SNAPSHOT_MAX_BYTES),
      }),
    ).toThrow()
    expect(() =>
      encodeSnapshot({ ...snapshot, description: '%'.repeat(45000) }),
    ).toThrow()
    expect(() =>
      decodeSnapshot(
        '/deck/snapshot?description=' + 'x'.repeat(SNAPSHOT_MAX_URL),
      ),
    ).toThrow()
    expect(() =>
      decodeSnapshot('/deck/snapshot?description=' + '%00'.repeat(43700)),
    ).toThrow()
  })
  it('retains card-count and total-quantity bounds', () => {
    expect(() =>
      encodeSnapshot({
        ...snapshot,
        cards: Array.from({ length: 2001 }, (_, i) => [i + 1, 0]),
      }),
    ).toThrow()
    expect(() =>
      encodeSnapshot({
        ...snapshot,
        cards: Array.from({ length: 11 }, (_, i) => [i + 1, 1000]),
      }),
    ).toThrow()
  })
})
