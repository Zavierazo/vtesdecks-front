import { TestBed } from '@angular/core/testing'
import { TranslocoTestingModule } from '@jsverse/transloco'
import { ApiHomeBanner } from '@models'
import { ApiDataService } from '@services'
import { AuthQuery } from '@state/auth/auth.query'
import { GoogleAnalyticsService } from 'ngx-google-analytics'
import { BehaviorSubject, Subject } from 'rxjs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdSenseDirective } from '../../../shared/directives/ad-sense.directive'
import { HomeCustomAdComponent } from './home-custom-ad.component'

describe('Home custom ad selection', () => {
  afterEach(() => {
    TestBed.resetTestingModule()
    vi.restoreAllMocks()
  })

  async function setup(isSupporter = false) {
    const supporter = new BehaviorSubject(isSupporter)
    const result = new Subject<ApiHomeBanner[]>()
    const getHomeBanners = vi.fn(() => result.asObservable())
    const initialize = vi
      .spyOn(AdSenseDirective.prototype, 'ngAfterViewInit')
      .mockImplementation(() => undefined)
    TestBed.configureTestingModule({
      imports: [
        HomeCustomAdComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        {
          provide: AuthQuery,
          useValue: {
            selectSupporter: () => supporter,
            isSupporter: () => supporter.value,
          },
        },
        { provide: ApiDataService, useValue: { getHomeBanners } },
        { provide: GoogleAnalyticsService, useValue: { event: vi.fn() } },
      ],
    })
    const fixture = TestBed.createComponent(HomeCustomAdComponent)
    fixture.componentRef.setInput('adSlot', 'main')
    await fixture.whenStable()
    const slot = () => fixture.nativeElement.querySelector('ins.adsbygoogle')
    const custom = () =>
      fixture.nativeElement.querySelector('[data-cy="home-custom-ad"]')
    return {
      fixture,
      result,
      getHomeBanners,
      supporter,
      initialize,
      slot,
      custom,
    }
  }

  it('waits for the backend and renders every selected banner in order', async () => {
    const { fixture, result, slot, initialize } = await setup()
    expect(slot()).toBeNull()
    result.next([
      { url: '/one', image: '/one.png' },
      { url: '/two', image: '/two.png', imageMobile: '/mobile.png' },
    ])
    await fixture.whenStable()
    const dom: HTMLElement = fixture.nativeElement
    expect(
      Array.from(dom.querySelectorAll('a'), (el) => el.getAttribute('href')),
    ).toEqual(['/one', '/two'])
    expect(
      Array.from(dom.querySelectorAll('source'), (el) =>
        el.getAttribute('srcset'),
      ),
    ).toEqual(['/one.png', '/mobile.png'])
    expect(initialize).not.toHaveBeenCalled()
  })

  it.each(['empty', 'failure'])(
    'initializes AdSense once for %s',
    async (mode) => {
      const { fixture, result, initialize, slot } = await setup()
      if (mode === 'empty') result.next([])
      else result.error(new Error('Unavailable'))
      await fixture.whenStable()
      expect(slot()).not.toBeNull()
      expect(initialize).toHaveBeenCalledTimes(1)
    },
  )

  it('skips requests for supporters and cancels an outstanding decision on upgrade', async () => {
    const { fixture, result, supporter, getHomeBanners, slot, custom } =
      await setup(true)
    expect(getHomeBanners).not.toHaveBeenCalled()
    supporter.next(false)
    expect(getHomeBanners).toHaveBeenCalledOnce()
    supporter.next(true)
    expect(result.observed).toBe(false)
    result.next([{ url: '/one', image: '/one.png' }])
    await fixture.whenStable()
    expect(custom()).toBeNull()
    expect(slot()).toBeNull()
  })
})
