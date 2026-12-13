const AD_URL = 'https://www.youtube.com/@VTES_ES'
const AD_IMAGE = 'https://cdn.vtesdecks.com/img/sponsors/conclave/main.png'
const AD_IMAGE_MOBILE =
  'https://cdn.vtesdecks.com/img/sponsors/conclave/mobile.png'

function stubBanners(selected: boolean, delay = 0) {
  cy.intercept('GET', '**/home/banners*', {
    statusCode: 200,
    delay,
    body: selected
      ? [{ url: AD_URL, image: AD_IMAGE, imageMobile: AD_IMAGE_MOBILE }]
      : [],
  }).as('homeBanners')
}

// Record slot IDs at initialization time, not just the final rendered DOM.
const AD_STUB = `
  var queuedAds = window.adsbygoogle || [];
  window.__adSlots = [];
  window.__adErrors = [];
  window.adsbygoogle = {
    push: function () {
      var slot = document.querySelector('ins.adsbygoogle:not([data-adsbygoogle-status])');
      if (!slot) {
        window.__adErrors.push('No available slot');
        throw new Error('adsbygoogle: No available slot');
      }
      window.__adSlots.push(slot.getAttribute('data-ad-slot'));
      slot.setAttribute('data-adsbygoogle-status', 'done');
    }
  };
  queuedAds.forEach(function (request) { window.adsbygoogle.push(request); });
`

function expectMainInitializations(count: number) {
  cy.window().should((win) => {
    const ads = win as unknown as { __adSlots: string[]; __adErrors: string[] }
    expect(ads.__adErrors).to.deep.equal([])
    expect(
      ads.__adSlots.filter((slot) => slot === '6580167823'),
    ).to.have.length(count)
    expect(
      ads.__adSlots.filter((slot) => slot === '7683446640'),
    ).to.have.length(1)
  })
}

describe('Home custom ad', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/pagead/js/adsbygoogle.js*', {
      statusCode: 200,
      headers: { 'content-type': 'application/javascript' },
      body: AD_STUB,
    }).as('adScript')
  })

  it('never initializes the replaced main slot while banner selection is pending', () => {
    stubBanners(true, 700)
    cy.visitApp('/')
    cy.wait(['@adScript', '@homeBanners'])
    cy.get('[data-cy="home-custom-ad"]').should('be.visible')
    expectMainInitializations(0)
  })

  it('initializes the fallback once when the backend returns no banners', () => {
    stubBanners(false, 500)
    cy.visitApp('/')
    cy.wait(['@adScript', '@homeBanners'])
    cy.get('app-home-custom-ad ins').should(
      'have.attr',
      'data-adsbygoogle-status',
      'done',
    )
    expectMainInitializations(1)
  })

  it('initializes both home slots when the original AdSense script loads late', () => {
    stubBanners(false, 500)
    cy.intercept('GET', '**/pagead/js/adsbygoogle.js*', {
      statusCode: 200,
      delay: 2000,
      headers: { 'content-type': 'application/javascript' },
      body: AD_STUB,
    }).as('lateAdScript')
    cy.visitApp('/')
    cy.wait(['@homeBanners', '@lateAdScript'])
    expectMainInitializations(1)
  })

  it('shows the custom ad instead of AdSense when enabled for everyone', () => {
    stubBanners(true)
    cy.visitApp('/')
    cy.wait('@homeBanners')
    cy.get('[data-cy="home-custom-ad"]').should('be.visible')
    cy.get('[data-cy="home-custom-ad"] a')
      .should('have.attr', 'href', AD_URL)
      .and('have.attr', 'target', '_blank')
    cy.get('[data-cy="home-custom-ad"] img').should(
      'have.attr',
      'src',
      AD_IMAGE,
    )
    cy.get('[data-cy="home-custom-ad-badge"]')
      .should('be.visible')
      .and('not.be.empty')
    cy.get('app-home-custom-ad app-ad-sense').should('not.exist')
  })
})
