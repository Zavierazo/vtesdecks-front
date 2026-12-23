import { Component, inject } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PreviousRouteService } from './previous-route-service'

@Component({ selector: 'app-test-profile', template: '' })
class ProfilePage {}

@Component({ selector: 'app-test-deck', template: '' })
class DeckPage {
  readonly source = inject(PreviousRouteService).getPreviousUrl()
}

describe(PreviousRouteService.name, () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uses the previous app route on the first deck visit, even with a document referrer', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(
      'https://example.test/',
    )
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'user/:username', component: ProfilePage },
          { path: 'deck/:id', component: DeckPage },
        ]),
      ],
    })
    const harness = await RouterTestingHarness.create('/user/player#decks')

    const deck = await harness.navigateByUrl('/deck/deck-1', DeckPage)

    expect(deck.source).toBe('/user/player#decks')
    expect(TestBed.inject(PreviousRouteService).getPreviousUrl()).toBe(
      '/user/player#decks',
    )
  })

  it('uses the document referrer when a deck is the initial route', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(
      'https://vtesdecks.com/user/player',
    )
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'deck/:id', component: DeckPage }])],
    })
    const harness = await RouterTestingHarness.create()

    const deck = await harness.navigateByUrl('/deck/deck-1', DeckPage)

    expect(deck.source).toBe('https://vtesdecks.com/user/player')
  })
})
