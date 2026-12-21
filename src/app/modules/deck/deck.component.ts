import { DeckManagementService } from '../decks/deck-management.service'
import { encodeSnapshot } from '../../utils/deck-snapshot'
import { deckSeo } from '../../services/seo-route.config'
import { DeckSnapshot } from '../../models/deck-snapshot'
import { ShareDeckComponent } from '../deck-shared/share-deck/share-deck.component'
import { DeckShareService } from '../../services/deck-share.service'
import { DeckSnapshotService } from '../../services/deck-snapshot.service'
import { ConnectivityService } from '../../services/connectivity.service'
import { Clipboard } from '@angular/cdk/clipboard'
import {
  AsyncPipe,
  CurrencyPipe,
  DecimalPipe,
  NgClass,
  NgTemplateOutlet,
} from '@angular/common'
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  Injector,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core'
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
} from '@angular/router'
import { ClanTranslocoPipe } from '@deck-shared/clan-transloco/clan-transloco.pipe'
import { CryptCardComponent } from '@deck-shared/crypt-card/crypt-card.component'
import { CryptGridCardComponent } from '@deck-shared/crypt-grid-card/crypt-grid-card.component'
import { CryptComponent } from '@deck-shared/crypt/crypt.component'
import { DeckComparisonModalComponent } from '@deck-shared/deck-comparison-modal/deck-comparison-modal.component'
import { DeckComparisonComponent } from '@deck-shared/deck-comparison/deck-comparison.component'
import { DeckExportService } from '@deck-shared/deck-export.service'
import { DisciplineTranslocoPipe } from '@deck-shared/discipline-transloco/discipline-transloco.pipe'
import { LibraryListComponent } from '@deck-shared/library-list/library-list.component'
import { PrintProxyModalComponent } from '@deck-shared/print-proxy-modal/print-proxy-modal.component'
import { ShoppingOptimizerModalComponent } from '@deck-shared/shopping-optimizer-modal/shopping-optimizer-modal.component'
import { environment } from '@environments/environment'
import {
  TranslocoDirective,
  TranslocoPipe,
  TranslocoService,
} from '@jsverse/transloco'
import { TranslocoDatePipe } from '@jsverse/transloco-locale'
import {
  ApiCard,
  ApiDeck,
  ApiDecks,
  DeckCryptSortBy,
  DeckLibrarySortBy,
} from '@models'
import {
  NgbDropdown,
  NgbDropdownItem,
  NgbDropdownMenu,
  NgbDropdownToggle,
  NgbModal,
  NgbPopover,
  NgbRating,
  NgbTooltip,
} from '@ng-bootstrap/ng-bootstrap'
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy'
import {
  ApiDataService,
  DeckHistoryService,
  LocalStorageService,
  MediaService,
  PreviousRouteService,
  SeoService,
  ToastService,
} from '@services'
import { AdSenseComponent } from '@shared/components/ad-sense/ad-sense.component'
import { AchievementPointsShieldComponent } from '@shared/components/achievement-points-shield/achievement-points-shield.component'
import { AnimatedDigitComponent } from '@shared/components/animated-digit/animated-digit.component'
import { DeleteDialogComponent } from '@shared/components/delete-dialog/delete-dialog.component'
import { LoadingComponent } from '@shared/components/loading/loading.component'
import { MarkdownTextComponent } from '@shared/components/markdown-text/markdown-text.component'
import { QuickReactionsComponent } from '@shared/components/quick-reactions/quick-reactions.component'
import { ToggleIconComponent } from '@shared/components/toggle-icon/toggle-icon.component'
import { UserFollowButtonComponent } from '@shared/components/user-follow-button/user-follow-button.component'
import { IsLoggedDirective } from '@shared/directives/is-logged.directive'
import { TranslocoFallbackPipe } from '@shared/pipes/transloco-fallback'
import { AuthQuery } from '@state/auth/auth.query'
import { AuthService } from '@state/auth/auth.service'
import { CryptQuery } from '@state/crypt/crypt.query'
import { DeckBuilderService } from '@state/deck-builder/deck-builder.service'
import { DeckQuery } from '@state/deck/deck.query'
import { DeckService } from '@state/deck/deck.service'
import { DecksService } from '@state/decks/decks.service'
import { getClanIcon, getDisciplineIcon, isSupporter } from '@utils'
import { deckAuthorName } from '../../utils/deck-author'
import { NgxGoogleAnalyticsModule } from 'ngx-google-analytics'
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  filter,
  finalize,
  map,
  merge,
  Observable,
  of,
  shareReplay,
  startWith,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs'
import { AddDeckToCollectionModalComponent } from '../collection/add-deck-to-collection-modal/add-deck-to-collection-modal.component'
import { CommentsComponent } from '../comments/comments.component'
import { DrawCardsComponent } from '../deck-builder/draw-cards/draw-cards.component'
import { DeckCardComponent } from '../deck-card/deck-card.component'
import { FinalTableComponent } from './final-table/final-table.component'

const CRYPT_SORT_KEY = 'deck-view-crypt-sort'
const LIBRARY_SORT_KEY = 'deck-view-library-sort'

@UntilDestroy()
@Component({
  selector: 'app-deck',
  providers: [DeckManagementService],
  templateUrl: './deck.component.html',
  styleUrls: ['./deck.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ShareDeckComponent,
    FinalTableComponent,
    AchievementPointsShieldComponent,
    LoadingComponent,
    TranslocoDirective,
    NgbDropdown,
    NgbDropdownToggle,
    NgbDropdownMenu,
    NgbDropdownItem,
    NgbTooltip,
    NgClass,
    RouterLink,
    NgxGoogleAnalyticsModule,
    AnimatedDigitComponent,
    NgbRating,
    IsLoggedDirective,
    NgbPopover,
    CryptComponent,
    LibraryListComponent,
    CommentsComponent,
    QuickReactionsComponent,
    AsyncPipe,
    CurrencyPipe,
    DecimalPipe,
    TranslocoFallbackPipe,
    DisciplineTranslocoPipe,
    ClanTranslocoPipe,
    TranslocoPipe,
    TranslocoDatePipe,
    AdSenseComponent,
    MarkdownTextComponent,
    DeckCardComponent,
    ToggleIconComponent,
    CryptGridCardComponent,
    UserFollowButtonComponent,
    NgTemplateOutlet,
    DeckComparisonComponent,
  ],
})
export class DeckComponent implements OnInit, AfterViewInit {
  readonly management = inject(DeckManagementService)
  private readonly deckShare = inject(DeckShareService)

  async toggleVisibility(): Promise<void> {
    const deck = this.currentDeck
    if (this.isSnapshot || !deck?.owner || deck.type !== 'COMMUNITY') {
      return
    }
    await this.management.quickAction(deck, 'visibility')
  }

  get snapshot(): DeckSnapshot {
    if (this.isSnapshot && this.snapshotData) {
      return this.snapshotData
    }
    const deck = this.currentDeck
    return {
      name: deck?.name ?? '',
      author: deck?.author ?? '',
      description: deck?.description ?? '',
      cards: [...(deck?.crypt ?? []), ...(deck?.library ?? [])].map((card) => [
        card.id,
        card.number,
      ]),
    }
  }
  private static readonly similarDecksLimit = 4
  private readonly route = inject(ActivatedRoute)
  private readonly seoService = inject(SeoService)
  private readonly deckQuery = inject(DeckQuery)
  private readonly deckService = inject(DeckService)
  private readonly decksService = inject(DecksService)
  private readonly deckBuilderService = inject(DeckBuilderService)
  private readonly authQuery = inject(AuthQuery)
  private readonly authService = inject(AuthService)
  private readonly toastService = inject(ToastService)
  private readonly apiDataService = inject(ApiDataService)
  private readonly deckExport = inject(DeckExportService)
  private readonly changeDetectorRef = inject(ChangeDetectorRef)
  private readonly previousRouteService = inject(PreviousRouteService)
  private readonly mediaService = inject(MediaService)
  private readonly modalService = inject(NgbModal)
  private readonly cryptQuery = inject(CryptQuery)
  private readonly router = inject(Router)
  private readonly clipboard = inject(Clipboard)
  private readonly translocoService = inject(TranslocoService)
  private readonly deckHistoryService = inject(DeckHistoryService)
  private readonly localStorageService = inject(LocalStorageService)
  private readonly injector = inject(Injector)

  isSnapshot = false
  readonly snapshotError = signal<string | undefined>(undefined)
  readonly unknownSnapshotCards = signal<ApiCard[]>([])
  private readonly snapshotLoading = new BehaviorSubject(true)
  private readonly snapshotRetry = new Subject<void>()
  private snapshotDeck?: ApiDeck
  private snapshotData?: DeckSnapshot

  private get currentDeck(): ApiDeck | undefined {
    return this.isSnapshot ? this.snapshotDeck : this.deckQuery.getDeck()
  }

  id!: string

  comparisonDeckId: string | null = null

  isLoading$!: Observable<boolean>

  isAuthenticated$!: Observable<boolean>

  deck$!: Observable<ApiDeck | undefined>

  similarDecks$!: Observable<ApiDecks>

  isMobile$!: Observable<boolean>

  isMobileOrTablet$!: Observable<boolean>

  isAdmin$!: Observable<boolean>

  isBookmarked = false

  bookmarkCount = 0

  readonly personalRating = signal<number | null>(null)
  readonly displayedRating = signal<number | null>(null)
  readonly ratingPending = signal(false)
  readonly communityRating = signal<{ rate: number; votes: number } | null>(
    null,
  )

  isSupporter = false
  readonly deckAuthorName = deckAuthorName

  collectionTracker = false

  cdnDomain = environment.cdnDomain

  sortByCrypt = this.readSortPreference<DeckCryptSortBy>(
    CRYPT_SORT_KEY,
    'capacity',
    ['capacity', 'name', 'quantity', 'clan', 'group'],
  )

  sortByLibrary = this.readSortPreference<DeckLibrarySortBy>(
    LIBRARY_SORT_KEY,
    'name',
    ['name', 'quantity'],
  )

  displayMode$ = this.authQuery.selectDeckDisplayMode()
  displayModeOptions = [
    {
      option: 'grid',
      icon: 'grid-fill',
      label: 'shared.grid',
    },
    {
      option: 'list',
      icon: 'list',
      label: 'shared.list',
    },
  ]

  ngOnInit() {
    this.isSnapshot = this.route.snapshot.data['snapshot'] === true
    this.isLoading$ = this.isSnapshot
      ? this.snapshotLoading.asObservable()
      : this.deckQuery.selectLoading()
    this.isAuthenticated$ = this.authQuery.selectAuthenticated()
    this.isMobile$ = this.mediaService.observeMobile()
    this.isMobileOrTablet$ = this.mediaService.observeMobileOrTablet()
    this.isAdmin$ = this.authQuery.selectAdmin()
    if (this.isSnapshot) {
      this.initSnapshot()
      return
    }
    this.deck$ = this.deckQuery.selectDeck().pipe(
      untilDestroyed(this),
      tap((deck) => {
        this.isBookmarked = deck?.favorite ?? false
        this.bookmarkCount = deck?.bookmarks ?? 0
        this.isSupporter = isSupporter(deck?.user?.roles)
        const collectionTrackerOwner = deck?.owner ? deck.collection : false
        this.collectionTracker =
          this.collectionTracker || collectionTrackerOwner
        if (deck) {
          this.seoService.update(deckSeo(deck))
          this.deckHistoryService.addVisitedDeck(
            deck.id,
            deck.name,
            deckAuthorName(deck),
          )
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    )
    this.route.paramMap.pipe(untilDestroyed(this)).subscribe((params) => {
      this.id = params.get('id')!
      this.personalRating.set(null)
      this.displayedRating.set(null)
      this.communityRating.set(null)
      this.fetchSimilarDecks()
    })
  }

  private initSnapshot(): void {
    const service = this.injector.get(DeckSnapshotService)
    const resumed = this.injector.get(ConnectivityService).resumed
    // Local state only: never replace the saved deck in DeckStore.
    this.deck$ = combineLatest([
      this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
      ),
      merge(
        this.snapshotRetry,
        resumed.pipe(filter(() => this.snapshotError() === 'catalog_error')),
      ).pipe(startWith(undefined)),
    ]).pipe(
      switchMap(() => {
        this.snapshotDeck = undefined
        this.snapshotData = undefined
        this.unknownSnapshotCards.set([])
        this.snapshotError.set(undefined)
        this.snapshotLoading.next(true)
        return service.load(this.router.url).pipe(
          map(({ deck, unknown, snapshot }) => {
            this.snapshotData = snapshot
            this.snapshotDeck = deck
            this.unknownSnapshotCards.set(unknown)
            return deck
          }),
          catchError((error: unknown) => {
            this.snapshotError.set(
              error instanceof Error && error.message === 'catalog_error'
                ? 'catalog_error'
                : 'invalid',
            )
            return of(undefined)
          }),
          tap(() => this.snapshotLoading.next(false)),
          startWith(undefined),
        )
      }),
      untilDestroyed(this),
    )
  }

  retrySnapshot(): void {
    this.snapshotRetry.next()
  }

  onChangeDisplayMode(displayMode: string) {
    const displayModeValue = displayMode as 'list' | 'grid'
    this.authService.updateDeckDisplayMode(displayModeValue)
  }

  fetchSimilarDecks() {
    if (this.isSnapshot) {
      return
    }
    this.similarDecks$ = this.deckService.getSimilarDecks(
      DeckComponent.similarDecksLimit,
    )
  }

  ngAfterViewInit(): void {
    if (this.isSnapshot) {
      return
    }
    const deck = this.currentDeck
    const isSpoilerPreconstructed =
      deck?.type === 'PRECONSTRUCTED' && deck.tags?.includes('spoiler')
    const viewTrigger$: Observable<unknown> = isSpoilerPreconstructed
      ? of(undefined)
      : timer(5000)

    viewTrigger$
      .pipe(
        untilDestroyed(this),
        switchMap(() =>
          this.apiDataService.deckView(
            this.id,
            this.previousRouteService.getPreviousUrl(),
          ),
        ),
        tap(() => this.decksService.markVisited(this.id)),
      )
      .subscribe()
  }

  @ViewChild('bookmarkTooltip') set favoriteTooltip(tooltip: NgbTooltip) {
    if (
      this.currentDeck?.owner ||
      this.isBookmarked ||
      !tooltip ||
      !this.authQuery.isAuthenticated()
    ) {
      return
    }
    tooltip.open()
    setTimeout(() => tooltip.close(), 2000)
  }

  rateDeck(rating: number) {
    if (
      this.isSnapshot ||
      this.currentDeck?.owner ||
      this.ratingPending() ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return
    }
    const deckId = this.id
    const previousRating = this.displayedRating() ?? this.currentDeck?.rate ?? 0
    this.displayedRating.set(rating)
    this.ratingPending.set(true)
    this.apiDataService
      .rateDeck(deckId, rating)
      .pipe(
        tap(() => {
          if (this.id === deckId) {
            this.personalRating.set(rating)
            this.toastService.show(
              this.translocoService.translate('deck.rate_success'),
              { classname: 'bg-success text-light', delay: 5000 },
            )
          }
        }),
        switchMap(() =>
          this.apiDataService.getDeck(deckId).pipe(catchError(() => of(null))),
        ),
        finalize(() => this.ratingPending.set(false)),
        untilDestroyed(this),
      )
      .subscribe({
        next: (deck) => {
          if (deck && this.id === deckId) {
            this.communityRating.set({
              rate: deck.rate ?? 0,
              votes: deck.votes,
            })
          }
        },
        error: () => {
          if (this.id !== deckId) {
            return
          }
          this.displayedRating.set(previousRating)
          this.toastService.show(
            this.translocoService.translate('deck.rate_failed'),
            { classname: 'bg-danger text-light', delay: 5000 },
          )
        },
      })
  }

  toggleBookmark() {
    if (this.isSnapshot || this.currentDeck?.owner) {
      return
    }
    const bookmark = !this.isBookmarked
    this.apiDataService
      .bookmarkDeck(this.id, bookmark)
      .pipe(untilDestroyed(this))
      .subscribe({
        error: () =>
          this.toastService.show(
            this.translocoService.translate('deck.bookmark_error'),
            { classname: 'bg-danger text-light', delay: 5000 },
          ),
        complete: () => {
          this.isBookmarked = bookmark
          this.bookmarkCount = Math.max(
            0,
            this.bookmarkCount + (bookmark ? 1 : -1),
          )
          this.changeDetectorRef.detectChanges()
        },
      })
  }

  getClanIcon(clan: string): string | undefined {
    return getClanIcon(clan)
  }

  getDisciplineIcon(discipline: string, superior: boolean): string | undefined {
    return getDisciplineIcon(discipline, superior)
  }

  openCryptCard(card: ApiCard, cardList: ApiCard[]): void {
    if (!this.cryptQuery.getEntity(card.id)) {
      // Loading...
      return
    }
    const modalRef = this.modalService.open(CryptCardComponent, {
      size: 'lg',
      centered: true,
      scrollable: true,
    })
    const cryptList = cardList
      .map((c) => this.cryptQuery.getEntity(c.id))
      .filter(Boolean)
    const current = cryptList.find((c) => c?.id === card.id)
    modalRef.componentInstance.cardList = cryptList
    modalRef.componentInstance.index = current ? cryptList.indexOf(current) : 0
  }

  onOpenInBuilder(): void {
    if (this.unknownSnapshotCards().length) {
      return
    }
    this.router.navigateByUrl('/decks/builder', {
      state: { deck: structuredClone(this.currentDeck) },
    })
  }

  onShare(): void {
    if (!this.isSnapshot) {
      void this.deckShare.share(`https://${environment.domain}/deck/${this.id}`)
      return
    }
    if (!this.snapshotData) return

    try {
      const { origin } = window.location
      const url = new URL(encodeSnapshot(this.snapshotData, origin), origin)
      void this.deckShare.share(url.href)
    } catch {
      this.toastService.show(
        this.translocoService.translate('snapshot.encode_error'),
        { classname: 'bg-danger text-light', delay: 5000 },
      )
    }
  }

  async onEmbed(): Promise<void> {
    if (this.isSnapshot) {
      return
    }
    // Lazy import to keep the embed modal out of the deck chunk
    const { EmbedSnippetModalComponent } =
      await import('@deck-shared/embed-snippet-modal/embed-snippet-modal.component')
    const modalRef = this.modalService.open(EmbedSnippetModalComponent, {
      size: 'xl',
      centered: true,
      scrollable: true,
    })
    modalRef.componentInstance.deckId = this.id
    modalRef.componentInstance.deckName = this.currentDeck?.name
  }

  onTag(tag: string): void {
    this.router.navigate(['/decks'], { queryParams: { tags: tag } })
  }

  onExportFile(type: string): void {
    const deck = this.currentDeck
    if (!this.isSnapshot && deck?.id === this.id) {
      const canReadHistory =
        deck.type === 'COMMUNITY' &&
        (deck.owner === true || this.authQuery.isAdmin())
      this.deckExport
        .download(deck.id, type, deck.name, canReadHistory)
        .pipe(untilDestroyed(this))
        .subscribe()
    }
  }

  onCopyToClipboard(type: string): void {
    if (this.isSnapshot) {
      return
    }
    this.apiDataService.getExportDeck(this.id, type).subscribe((data) => {
      this.clipboard.copy(data)
      this.toastService.show(
        this.translocoService.translate('deck.deck_copied'),
        { classname: 'bg-success text-light', delay: 5000 },
      )
    })
  }

  onDraw(): void {
    if (this.unknownSnapshotCards().length) {
      return
    }
    const modalRef = this.modalService.open(DrawCardsComponent, {
      size: 'xl',
      centered: true,
      scrollable: true,
    })
    modalRef.componentInstance.cards = [
      ...(this.currentDeck?.crypt ?? []),
      ...(this.currentDeck?.library ?? []),
    ]
  }

  onPrint(): void {
    if (this.unknownSnapshotCards().length) {
      return
    }
    const modalRef = this.modalService.open(PrintProxyModalComponent, {
      size: 'xl',
      centered: true,
      scrollable: true,
    })
    modalRef.componentInstance.title = this.currentDeck?.name
    modalRef.componentInstance.cards = [
      ...(this.currentDeck?.crypt ?? []),
      ...(this.currentDeck?.library ?? []),
    ]
  }

  onHowToBuy(): void {
    const deck = this.currentDeck
    const cards = [...(deck?.crypt ?? []), ...(deck?.library ?? [])]
    if (cards.length === 0) {
      return
    }
    const modalRef = this.modalService.open(ShoppingOptimizerModalComponent, {
      size: 'xl',
      centered: true,
      scrollable: true,
    })
    modalRef.componentInstance.title = deck?.name
    modalRef.componentInstance.cards = cards
    modalRef.componentInstance.allowExcludeOwned = true
  }

  onAddToCollection(deck: ApiDeck): void {
    const modalRef = this.modalService.open(AddDeckToCollectionModalComponent, {
      centered: true,
    })
    modalRef.componentInstance.preselectedDeck = deck
  }

  async onAddMissingToWishlist(): Promise<void> {
    const deck = this.currentDeck
    const cards = [...(deck?.crypt ?? []), ...(deck?.library ?? [])]
    if (cards.length === 0) {
      return
    }
    // Lazy import to keep the wishlist modal out of the deck chunk
    const { AddMissingToWishlistModalComponent } =
      await import('../wishlist/add-missing-to-wishlist-modal/add-missing-to-wishlist-modal.component')
    const modalRef = this.modalService.open(
      AddMissingToWishlistModalComponent,
      {
        size: 'lg',
        centered: true,
        scrollable: true,
      },
    )
    modalRef.componentInstance.init(
      cards.map((card) => ({ cardId: card.id, number: card.number })),
    )
  }

  onCollectionTracker(): void {
    if (this.isSnapshot) {
      return
    }
    this.collectionTracker = !this.collectionTracker
    const deck = this.currentDeck
    if (deck) {
      const { owner } = deck
      if (owner) {
        this.deckService
          .toggleCollectionTracker(this.collectionTracker)
          .pipe(
            untilDestroyed(this),
            switchMap(() =>
              this.deckService.getDeck(this.id, this.collectionTracker),
            ),
          )
          .subscribe()
      } else {
        this.deckService
          .getDeck(this.id, this.collectionTracker)
          .pipe(untilDestroyed(this))
          .subscribe()
      }
    }
  }

  onChangeSortByLibrary(sortBy: DeckLibrarySortBy): void {
    this.sortByLibrary = sortBy
    this.localStorageService.setValue(LIBRARY_SORT_KEY, sortBy)
  }

  onChangeSortByCrypt(sortBy: DeckCryptSortBy): void {
    this.sortByCrypt = sortBy
    this.localStorageService.setValue(CRYPT_SORT_KEY, sortBy)
  }

  private readSortPreference<Sort extends string>(
    key: string,
    fallback: Sort,
    options: readonly Sort[],
  ): Sort {
    try {
      const saved = this.localStorageService.getValue<unknown>(key)
      return options.find((option) => option === saved) ?? fallback
    } catch {
      return fallback
    }
  }

  deleteDeck(): void {
    if (this.isSnapshot) {
      return
    }
    const deckId = this.currentDeck?.id
    if (deckId) {
      const modalRef = this.modalService.open(DeleteDialogComponent, {
        size: 'md',
        centered: true,
      })
      modalRef.componentInstance.titleLabel = 'deck_builder.delete_title'
      modalRef.componentInstance.messageLabel = 'deck_builder.delete_message'
      modalRef.closed
        .pipe(
          untilDestroyed(this),
          filter((result) => result),
          switchMap((result) =>
            this.deckBuilderService
              .deleteDeck(deckId, result === 'PERMANENT')
              .pipe(
                untilDestroyed(this),
                tap(() => {
                  this.toastService.show(
                    this.translocoService.translate(
                      'deck_builder.delete_successful',
                    ),
                    { classname: 'bg-success text-light', delay: 5000 },
                  )
                  this.decksService.reset()
                  this.router.navigate(['/decks'], {
                    queryParams: { type: 'USER' },
                  })
                }),
              ),
          ),
        )
        .subscribe({
          error: () => {
            this.toastService.show(
              this.translocoService.translate('shared.unexpected_error'),
              { classname: 'bg-danger text-light', delay: 10000 },
            )
          },
        })
    }
  }

  onCompare(): void {
    if (this.isSnapshot) {
      return
    }
    const modalRef = this.modalService.open(DeckComparisonModalComponent, {
      size: 'md',
      centered: true,
    })
    const lastVisited = this.deckHistoryService
      .getLastVisitedDecks()
      .filter((d) => d.id !== this.id)
    modalRef.componentInstance.setLastVisitedDecks(lastVisited)
    modalRef.closed.pipe(untilDestroyed(this)).subscribe((result) => {
      if (result?.deckId) {
        this.compare(result.deckId)
      }
    })
  }

  compare(deckId: string | null): void {
    this.comparisonDeckId = deckId
    this.changeDetectorRef.detectChanges()
  }

  get cryptCards(): ApiCard[] | undefined {
    return this.currentDeck?.crypt?.slice().sort((a, b) => {
      if (this.sortByCrypt === 'quantity') {
        return this.sort(b.number, a.number)
      } else {
        const cardA = this.cryptQuery.getEntity(a.id)
        const cardB = this.cryptQuery.getEntity(b.id)
        if (!cardA || !cardB) {
          return this.sort(b.number, a.number)
        }
        return this.sort(
          cardA[this.sortByCrypt],
          cardB[this.sortByCrypt],
          this.sortByCrypt === 'capacity' ? 'desc' : 'asc',
        )
      }
    })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sort(a: any, b: any, sortByOrder: 'asc' | 'desc' = 'asc'): number {
    if (a === b) {
      return 0
    }
    if (sortByOrder === 'asc') {
      if (a === undefined) return -1
      if (b === undefined) return 1
      return a > b ? 1 : -1
    } else {
      if (a === undefined) return 1
      if (b === undefined) return -1
      return a < b ? 1 : -1
    }
  }
}
