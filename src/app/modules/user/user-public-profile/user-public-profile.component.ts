import {
  AsyncPipe,
  DatePipe,
  DecimalPipe,
  NgTemplateOutlet,
} from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { TranslocoDirective, TranslocoPipe } from '@jsverse/transloco'
import {
  ApiAchievementFamily,
  ApiCollection,
  ApiDeck,
  ApiPublicUser,
} from '@models'
import { NgbModal, NgbPopover } from '@ng-bootstrap/ng-bootstrap'
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy'
import { ApiDataService } from '@services'
import { AchievementPointsShieldComponent } from '@shared/components/achievement-points-shield/achievement-points-shield.component'
import { UserFollowButtonComponent } from '@shared/components/user-follow-button/user-follow-button.component'
import { DecksQuery } from '@state/decks/decks.query'
import { DecksService } from '@state/decks/decks.service'
import { AuthQuery } from '@state/auth/auth.query'
import { isSupporter } from '@utils'
import { catchError, Observable, of, Subscription, tap } from 'rxjs'
import { CollectionApiDataService } from '../../collection/services/collection-api.data.service'
import { WishlistApiDataService } from '../../wishlist/services/wishlist-api.data.service'
import { AdminUserSettingsComponent } from '../admin-user-settings/admin-user-settings.component'
import { DeckCardComponent } from '../../deck-card/deck-card.component'

@UntilDestroy()
@Component({
  selector: 'app-user-public-profile',
  templateUrl: './user-public-profile.component.html',
  styleUrls: ['./user-public-profile.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslocoDirective,
    DeckCardComponent,
    AsyncPipe,
    RouterLink,
    TranslocoPipe,
    UserFollowButtonComponent,
    NgbPopover,
    NgTemplateOutlet,
    DatePipe,
    DecimalPipe,
    AchievementPointsShieldComponent,
  ],
})
export class UserPublicProfileComponent implements OnInit {
  private route = inject(ActivatedRoute)
  private decksService = inject(DecksService)
  private decksQuery = inject(DecksQuery)
  private collectionApiService = inject(CollectionApiDataService)
  private wishlistApiService = inject(WishlistApiDataService)
  private apiDataService = inject(ApiDataService)
  private authQuery = inject(AuthQuery)
  private modalService = inject(NgbModal)

  username = signal<string>('')
  user = signal<ApiPublicUser | undefined>(undefined)
  isSupporter = computed(() => isSupporter(this.user()?.roles))
  followersCount = computed(() => this.user()?.followers?.length || 0)
  followingCount = computed(() => this.user()?.following?.length || 0)
  decks$!: Observable<ApiDeck[]>
  total$!: Observable<number>
  loading$!: Observable<boolean>
  collection = signal<ApiCollection | undefined>(undefined)
  collectionLoading = signal<boolean>(false)
  wishlistAvailable = signal<boolean>(false)
  achievements = signal<ApiAchievementFamily[]>([])
  achievementsLoading = signal(false)
  achievementsError = signal(false)
  achievementsExpanded = signal(false)
  private achievementsLoaded = false
  private achievementsRequest?: Subscription
  readonly tournamentDecks = signal<ApiDeck[]>([])
  readonly tournamentTotal = signal(0)
  readonly tournamentLoading = signal(false)
  readonly tournamentError = signal(false)
  private tournamentRequest?: Subscription
  isOwner = computed(() => this.authQuery.getUser() === this.username())
  readonly isAdmin$ = this.authQuery.selectAdmin()
  displayedAchievements = computed(() => {
    const achievements = this.achievements()
    if (!this.isOwner()) return achievements
    return [
      ...achievements.filter((family) =>
        family.tiers.some((tier) => tier.earned),
      ),
      ...achievements.filter(
        (family) => !family.tiers.some((tier) => tier.earned),
      ),
    ]
  })
  ngOnInit() {
    this.loading$ = this.decksQuery.selectLoading()
    this.decks$ = this.decksQuery.selectAll()
    this.total$ = this.decksQuery.selectTotal()

    this.route.data.pipe(untilDestroyed(this)).subscribe((data) => {
      const user = data['user'] as ApiPublicUser
      if (user) {
        const username = user.user
        this.username.set(username)
        this.user.set(user)
        this.achievementsRequest?.unsubscribe()
        this.achievementsLoaded = false
        this.achievements.set([])
        this.achievementsLoading.set(false)
        this.achievementsError.set(false)
        this.achievementsExpanded.set(this.isOwner())
        this.loadUserDecks(username)
        this.resetTournamentDecks()
        this.loadUserBinders(username)
        this.loadUserWishlist(username)
        if (this.achievementsExpanded()) this.loadAchievements()
      }
    })
  }

  highestEarned(family: ApiAchievementFamily) {
    return family.tiers.filter((tier) => tier.earned).at(-1)
  }

  nextAchievement(family: ApiAchievementFamily) {
    return family.tiers.find((tier) => !tier.earned)
  }

  progressPercent(family: ApiAchievementFamily): number {
    if (!family.nextThreshold || family.progress === undefined) return 100
    const previous = this.highestEarned(family)?.threshold ?? 0
    return Math.min(
      100,
      Math.max(
        0,
        ((family.progress - previous) / (family.nextThreshold - previous)) *
          100,
      ),
    )
  }

  updateUserRoles(roles: string[]): void {
    this.user.update((user) => (user ? { ...user, roles } : user))
  }

  openAdminSettings(): void {
    const modalRef = this.modalService.open(AdminUserSettingsComponent, {
      size: 'xl',
      centered: true,
      scrollable: true,
    })
    modalRef.componentInstance.identifier = this.username()
    modalRef.componentInstance.veknIdChanged
      .pipe(untilDestroyed(this))
      .subscribe((veknId: string | null) => {
        const username = this.username()
        this.user.update((user) =>
          user
            ? {
                ...user,
                veknId: veknId ?? undefined,
                archonProfileUrl: undefined,
              }
            : user,
        )
        this.resetTournamentDecks()
        this.apiDataService
          .getPublicUser(username)
          .pipe(
            catchError(() => of(undefined)),
            untilDestroyed(this),
          )
          .subscribe((user) => {
            if (user && username === this.username()) {
              this.user.set(user)
            }
          })
      })
    modalRef.componentInstance.rolesChanged
      .pipe(untilDestroyed(this))
      .subscribe((roles: string[]) => this.updateUserRoles(roles))
  }

  toggleAchievements(): void {
    this.achievementsExpanded.update((expanded) => !expanded)
    if (this.achievementsExpanded()) this.loadAchievements()
  }

  loadAchievements(): void {
    if (this.achievementsLoaded || this.achievementsLoading()) return

    this.achievementsError.set(false)
    this.achievementsLoading.set(true)
    const request = this.isOwner()
      ? this.apiDataService.getMyAchievements()
      : this.apiDataService.getPublicUserAchievements(this.username())
    this.achievementsRequest = request.pipe(untilDestroyed(this)).subscribe({
      next: (achievements) => {
        this.achievementsLoaded = true
        this.achievements.set(achievements)
        this.achievementsLoading.set(false)
      },
      error: () => {
        this.achievementsError.set(true)
        this.achievementsLoading.set(false)
      },
    })
  }

  private loadUserDecks(username: string) {
    this.decksService.init({
      username,
      type: 'COMMUNITY',
      order: 'POPULAR',
    })
    this.decksService.getMore(6).pipe(untilDestroyed(this)).subscribe()
  }

  private resetTournamentDecks(): void {
    this.tournamentRequest?.unsubscribe()
    this.tournamentDecks.set([])
    this.tournamentTotal.set(0)
    this.tournamentLoading.set(false)
    this.loadMoreTournamentDecks()
  }

  loadMoreTournamentDecks(): void {
    if (this.tournamentLoading()) {
      return
    }
    const username = this.username()
    this.tournamentLoading.set(true)
    this.tournamentError.set(false)
    this.tournamentRequest = this.apiDataService
      .getUserTournamentDecks(username, this.tournamentDecks().length, 6)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (page) => {
          if (username !== this.username()) {
            return
          }
          this.tournamentDecks.update((decks) => [...decks, ...page.decks])
          this.tournamentTotal.set(page.total)
          this.tournamentLoading.set(false)
        },
        error: () => {
          if (username !== this.username()) {
            return
          }
          this.tournamentLoading.set(false)
          this.tournamentError.set(true)
        },
      })
  }

  private loadUserBinders(username: string) {
    this.collectionLoading.set(true)
    this.collectionApiService
      .getUserPublicCollections(username)
      .pipe(
        untilDestroyed(this),
        tap((collection) => {
          this.collection.set(collection)
          this.collectionLoading.set(false)
        }),
      )
      .subscribe()
  }

  private loadUserWishlist(username: string) {
    // Minimal probe (1 item) just to know whether a public wishlist exists.
    this.wishlistApiService
      .getUserPublicWishlist(username, {
        page: 0,
        pageSize: 1,
        sortBy: 'cardName',
        sortDirection: 'asc',
        filters: [],
      })
      .pipe(
        untilDestroyed(this),
        tap((page) =>
          this.wishlistAvailable.set((page?.totalElements ?? 0) > 0),
        ),
        catchError(() => {
          this.wishlistAvailable.set(false)
          return of(undefined)
        }),
      )
      .subscribe()
  }
}
