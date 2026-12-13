import { TestBed } from '@angular/core/testing'
import { TranslocoTestingModule } from '@jsverse/transloco'
import { ApiDataService, ToastService } from '@services'
import { of, throwError } from 'rxjs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HomeBannersComponent } from './home-banners.component'

describe('Home banner editor', () => {
  afterEach(() => TestBed.resetTestingModule())

  it('saves the displayed order and countries together and keeps failed edits for retry', async () => {
    const global = {
      name: 'Global',
      active: true,
      countries: [],
      url: '/global',
      image: '/desktop.png',
      imageMobile: null,
    }
    const api = {
      getAdminHomeBanners: () => of([global]),
      saveAdminHomeBanners: vi
        .fn()
        .mockReturnValueOnce(throwError(() => new Error('offline')))
        .mockReturnValue(of(undefined)),
    }
    TestBed.configureTestingModule({
      imports: [
        HomeBannersComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: ApiDataService, useValue: api },
        { provide: ToastService, useValue: { show: vi.fn() } },
      ],
    })
    const fixture = TestBed.createComponent(HomeBannersComponent)
    await fixture.whenStable()
    const editor = fixture.componentInstance
    editor.add()
    editor.banners
      .at(1)
      .patchValue({
        name: 'Brazil',
        countries: 'br, BR',
        url: '/br',
        image: '/br.png',
      })
    editor.move(1, -1)
    editor.banners.at(1).controls.active.setValue(false)
    editor.save()
    expect(api.saveAdminHomeBanners).toHaveBeenLastCalledWith([
      {
        name: 'Brazil',
        countries: ['BR'],
        url: '/br',
        image: '/br.png',
        imageMobile: null,
        active: true,
      },
      { ...global, active: false },
    ])
    expect(editor.saveError()).toBe(true)
    expect(editor.banners.dirty).toBe(true)
    editor.save()
    expect(editor.banners.pristine).toBe(true)
    editor.remove(1)
    editor.remove(0)
    editor.save()
    expect(api.saveAdminHomeBanners).toHaveBeenLastCalledWith([])
  })
})
