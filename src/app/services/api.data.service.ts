import { BACKGROUND_REFRESH } from '../http-retry.context'
import {
  ApiArchonAuthorization,
  ApiArchonCallback,
  ApiArchonStatus,
} from '../models/api-archon'
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'
import { environment } from '@environments/environment'
import { RETRY_REPEATABLE_POST } from '../http-retry.context'
import {
  ApiAdminScheduler,
  ApiAdminUser,
  ApiAdminUserAccess,
  ApiCard,
  ApiCardInfo,
  ApiCardScanRequest,
  ApiCardScanResponse,
  ApiCardToday,
  ApiChangelog,
  ApiCollectionCardStats,
  ApiComment,
  ApiContact,
  ApiCrypt,
  ApiDeck,
  ApiDeckArchetype,
  ApiDeckBuilder,
  ApiDeckBuilderHistory,
  ApiDeckLimitedFormat,
  ApiDecks,
  ApiFeatureFlag,
  ApiHistoricStatistic,
  ApiHome,
  ApiHomeBanner,
  ApiAdminHomeBanner,
  ApiLibrary,
  ApiProxy,
  ApiProxyCardOption,
  ApiPushConfig,
  ApiPushSubscription,
  ApiPublicUser,
  ApiAchievementFamily,
  ApiResetPassword,
  ApiResponse,
  ApiSearchResponse,
  ApiSet,
  ApiShop,
  ApiShoppingOptimizeRequest,
  ApiShoppingOptimizeResponse,
  ApiSuggestedCardsResponse,
  ApiUser,
  ApiUserCountry,
  ApiUserNotification,
  ApiUserSettings,
  ApiUserSettingsResponse,
  ApiUserTopMonth,
  ApiYearStatistic,
  FeatureFlagValue,
  MetaType,
} from '@models'
import { Observable, of, tap } from 'rxjs'
import { SessionStorageService } from './session-storage.service'
import { AuthQuery } from '@state/auth/auth.query'

@Injectable({
  providedIn: 'root',
})
export class ApiDataService {
  private httpClient = inject(HttpClient)
  private sessionStorageService = inject(SessionStorageService)
  private authQuery = inject(AuthQuery)

  private readonly loginPath = '/auth/login'
  private readonly loginOauthPath = '/auth/oauth/login'
  private readonly registerPath = '/auth/create'
  private readonly countryPath = '/auth/country'
  private readonly forgotPasswordPath = '/auth/forgot-password'
  private readonly publicUserPath = '/public/user'
  private readonly publicUserTopMonthPath = '/public/user/top-month'
  private readonly userValidatePath = '/user/validate'
  private readonly userRateDeckPath = '/user/decks/rating'
  private readonly userBookmarkDeckPath = '/user/decks/bookmark'
  private readonly userDeckReactionPath = '/user/decks/reaction'
  private readonly userCommentsPath = '/user/comments'
  private readonly userSettingsPath = '/user/settings'
  private readonly userRefreshPath = '/user/refresh'
  private readonly userDeckBuilderPath = '/user/decks/builder'
  private readonly userFollowPath = '/user/follow'
  private readonly decksPath = '/decks'
  private readonly deckDetailPath = '/decks/'
  private readonly deckTagsPath = '/decks/tags'
  private readonly deckHomePath = '/decks/home'
  private readonly limitedFormatsPath = '/limitedFormats'
  private readonly cardCryptPath = '/cards/crypt'
  private readonly cardCryptLastUpdatePath = '/cards/crypt/lastUpdate'
  private readonly cardCryptDetailPath = '/cards/crypt/'
  private readonly cardLibraryPath = '/cards/library'
  private readonly cardLibraryLastUpdatePath = '/cards/library/lastUpdate'
  private readonly cardLibraryDetailPath = '/cards/library/'
  private readonly cardScanPath = '/cards/scan'
  private readonly cardShopsPath = '/cards/shops'
  private readonly cardTodayPath = '/vtesdle/todayCard'
  private readonly commentsDeckPath = '/comments/decks/'
  private readonly contactPath = '/contact'
  private readonly errorPath = '/error'
  private readonly changelogPath = '/changelog'
  private readonly setsPath = '/sets'
  private readonly userNotificationsPath = '/user/notifications'
  private readonly userPushNotificationsPath = '/user/notifications/push'
  private readonly aiAskAsyncPath = '/ai/ask/async'
  private readonly proxyPath = '/proxy'
  private readonly proxyOptionsPath = '/proxy/options/'
  private readonly deckArchetypePath = '/deck-archetype'
  private readonly shoppingOptimizePath = '/shopping/optimize'
  private readonly adminPath = '/admin'
  private readonly adminUsersPath = `${this.adminPath}/users`
  private readonly featureFlagPath = '/feature-flag'

  login(
    username: string,
    password: string,
    recaptcha: string,
  ): Observable<ApiUser> {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    formData.append('g-recaptcha-response', recaptcha)
    return this.httpClient.post<ApiUser>(
      `${environment.api.baseUrl}${this.loginPath}`,
      formData,
      { context: this.repeatablePostContext() },
    )
  }

  getAdminUser(identifier: string): Observable<ApiAdminUser> {
    return this.httpClient.get<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}`,
    )
  }

  updateAdminUserAccess(
    identifier: string,
    access: ApiAdminUserAccess,
  ): Observable<ApiAdminUser> {
    return this.httpClient.put<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/access`,
      access,
    )
  }

  updateAdminUserEmail(
    identifier: string,
    email: string,
  ): Observable<ApiAdminUser> {
    return this.httpClient.put<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/email`,
      { email },
    )
  }

  updateAdminUserPatreonId(
    identifier: string,
    patreonId: string | null,
  ): Observable<ApiAdminUser> {
    return this.httpClient.put<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/patreon-id`,
      { patreonId },
    )
  }

  updateAdminUserVeknId(
    identifier: string,
    veknId: string | null,
  ): Observable<ApiAdminUser> {
    return this.httpClient.put<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/vekn-id`,
      { veknId },
    )
  }

  impersonateAdminUser(identifier: string): Observable<ApiUser> {
    return this.httpClient.post<ApiUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/impersonate`,
      null,
      { context: this.repeatablePostContext() },
    )
  }

  validateAdminUser(identifier: string): Observable<ApiAdminUser> {
    return this.httpClient.post<ApiAdminUser>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/validate`,
      null,
      { context: this.repeatablePostContext() },
    )
  }

  sendAdminUserPasswordReset(identifier: string): Observable<void> {
    return this.httpClient.post<void>(
      `${environment.api.baseUrl}${this.adminUsersPath}/${encodeURIComponent(identifier)}/password-reset`,
      null,
    )
  }

  getAdminSchedulers(): Observable<ApiAdminScheduler[]> {
    return this.httpClient.get<ApiAdminScheduler[]>(
      `${environment.api.baseUrl}${this.adminPath}/schedulers`,
    )
  }

  getHomeBanners(): Observable<ApiHomeBanner[]> {
    return this.httpClient.get<ApiHomeBanner[]>(
      `${environment.api.baseUrl}/home/banners`,
    )
  }

  getAdminHomeBanners(): Observable<ApiAdminHomeBanner[]> {
    return this.httpClient.get<ApiAdminHomeBanner[]>(
      `${environment.api.baseUrl}${this.adminPath}/home/banners`,
    )
  }

  saveAdminHomeBanners(banners: ApiAdminHomeBanner[]): Observable<void> {
    return this.httpClient.put<void>(
      `${environment.api.baseUrl}${this.adminPath}/home/banners`,
      banners,
    )
  }

  runAdminScheduler(key: string): Observable<void> {
    return this.httpClient.post<void>(
      `${environment.api.baseUrl}${this.adminPath}/schedulers/${encodeURIComponent(key)}`,
      null,
    )
  }

  loginOauth(token: string): Observable<ApiUser> {
    const formData = new FormData()
    formData.append('token', token)
    return this.httpClient.post<ApiUser>(
      `${environment.api.baseUrl}${this.loginOauthPath}`,
      formData,
      { context: this.repeatablePostContext() },
    )
  }

  register(
    username: string,
    email: string,
    password: string,
    confirmPassword: string,
    recaptcha: string,
  ): Observable<ApiResponse> {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('email', email)
    formData.append('password', password)
    formData.append('confirmPassword', confirmPassword)
    formData.append('g-recaptcha-response', recaptcha)
    return this.httpClient.post<ApiResponse>(
      `${environment.api.baseUrl}${this.registerPath}`,
      formData,
    )
  }

  getUserCountry(): Observable<ApiUserCountry> {
    return this.httpClient.get<ApiUserCountry>(
      `${environment.api.baseUrl}${this.countryPath}`,
    )
  }

  forgotPassword(email: string, recaptcha: string): Observable<ApiResponse> {
    const formData = new FormData()
    formData.append('email', email)
    formData.append('g-recaptcha-response', recaptcha)
    return this.httpClient.post<ApiResponse>(
      `${environment.api.baseUrl}${this.forgotPasswordPath}`,
      formData,
    )
  }

  verifyAccount(token: string): Observable<ApiResponse> {
    return this.httpClient.post<ApiResponse>(
      `${environment.api.baseUrl}/auth/verify`,
      { token },
    )
  }

  resetPassword(request: ApiResetPassword): Observable<ApiResponse> {
    return this.httpClient.put<ApiResponse>(
      `${environment.api.baseUrl}/auth/reset-password`,
      request,
    )
  }

  isAuthenticated(): Observable<boolean> {
    return this.httpClient.get<boolean>(
      `${environment.api.baseUrl}${this.userValidatePath}`,
    )
  }

  rateDeck(deck: string, rating: number): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userRateDeckPath}`,
      {
        deck,
        rating,
      },
      { context: this.repeatablePostContext() },
    )
  }

  bookmarkDeck(deck: string, bookmark: boolean): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userBookmarkDeckPath}`,
      {
        deck,
        favorite: bookmark,
      },
      { context: this.repeatablePostContext() },
    )
  }

  reactDeck(
    deck: string,
    reaction: string,
    active: boolean,
  ): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userDeckReactionPath}`,
      {
        deck,
        reaction,
        active,
      },
      { context: this.repeatablePostContext() },
    )
  }

  reactComment(
    id: number,
    reaction: string,
    active: boolean,
  ): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userCommentsPath}/${id}/reaction`,
      {
        reaction,
        active,
      },
      { context: this.repeatablePostContext() },
    )
  }

  getDeck(id: string, collectionTracker?: boolean): Observable<ApiDeck> {
    let params = new HttpParams()
    if (collectionTracker !== undefined) {
      params = params.set('collectionTracker', collectionTracker)
    }
    return this.httpClient.get<ApiDeck>(
      `${environment.api.baseUrl}${this.deckDetailPath}${id}`,
      { params },
    )
  }

  deckView(id: string, source: string): Observable<boolean> {
    const viewer = this.authQuery.getUser() ?? 'anonymous'
    const deckViewId = `deck-view-${viewer}-${id}`
    const deckView = this.sessionStorageService.getValue(deckViewId)
    if (deckView) {
      return of(true)
    }
    return this.httpClient
      .post<boolean>(
        `${environment.api.baseUrl}${this.deckDetailPath}${id}/view`,
        { source },
      )
      .pipe(tap(() => this.sessionStorageService.setValue(deckViewId, true)))
  }

  getDecks(
    offset: number,
    limit = 20,
    params?: { [key: string]: any },
  ): Observable<ApiDecks> {
    let httpParams = new HttpParams()
    httpParams = httpParams.set('offset', offset)
    httpParams = httpParams.set('limit', limit)
    if (params) {
      Object.keys(params).forEach((k) => {
        httpParams = httpParams.set(k, params[k])
      })
    }
    return this.httpClient.get<ApiDecks>(
      `${environment.api.baseUrl}${this.decksPath}`,
      { params: httpParams },
    )
  }

  getCrypt(id: number): Observable<ApiCrypt> {
    return this.httpClient.get<ApiCrypt>(
      `${environment.api.baseUrl}${this.cardCryptDetailPath}${id}`,
    )
  }

  getAllCrypt(background: boolean): Observable<ApiCrypt[]> {
    return this.httpClient.get<ApiCrypt[]>(
      `${environment.api.baseUrl}${this.cardCryptPath}`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, background) },
    )
  }

  getCryptLastUpdate(background: boolean): Observable<ApiCrypt> {
    return this.httpClient.get<ApiCrypt>(
      `${environment.api.baseUrl}${this.cardCryptLastUpdatePath}`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, background) },
    )
  }

  getLibrary(id: number): Observable<ApiLibrary> {
    return this.httpClient.get<ApiLibrary>(
      `${environment.api.baseUrl}${this.cardLibraryDetailPath}${id}`,
    )
  }

  getAllLibrary(background: boolean): Observable<ApiLibrary[]> {
    return this.httpClient.get<ApiLibrary[]>(
      `${environment.api.baseUrl}${this.cardLibraryPath}`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, background) },
    )
  }

  getLibraryLastUpdate(background: boolean): Observable<ApiLibrary> {
    return this.httpClient.get<ApiLibrary>(
      `${environment.api.baseUrl}${this.cardLibraryLastUpdatePath}`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, background) },
    )
  }

  scanCard(request: ApiCardScanRequest): Observable<ApiCardScanResponse> {
    return this.httpClient.post<ApiCardScanResponse>(
      `${environment.api.baseUrl}${this.cardScanPath}`,
      request,
      { context: this.repeatablePostContext() },
    )
  }

  getComments(deckId: string): Observable<ApiComment[]> {
    return this.httpClient.get<ApiComment[]>(
      `${environment.api.baseUrl}${this.commentsDeckPath}${deckId}`,
    )
  }

  addComment(comment: ApiComment): Observable<ApiComment> {
    return this.httpClient.post<ApiComment>(
      `${environment.api.baseUrl}${this.userCommentsPath}`,
      comment,
    )
  }

  editComment(comment: ApiComment): Observable<ApiComment> {
    return this.httpClient.put<ApiComment>(
      `${environment.api.baseUrl}${this.userCommentsPath}/${comment.id}`,
      comment,
    )
  }

  deleteComment(id: number): Observable<boolean> {
    return this.httpClient.delete<boolean>(
      `${environment.api.baseUrl}${this.userCommentsPath}/${id}`,
    )
  }

  contact(message: ApiContact): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.contactPath}`,
      message,
    )
  }

  updateSettings(
    settings: ApiUserSettings,
  ): Observable<ApiUserSettingsResponse> {
    return this.httpClient.put<ApiUserSettingsResponse>(
      `${environment.api.baseUrl}${this.userSettingsPath}`,
      settings,
    )
  }

  getDeckBuilder(id: string): Observable<ApiDeckBuilder> {
    return this.httpClient.get<ApiDeckBuilder>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}`,
    )
  }

  getDeckBuilderHistory(
    id: string,
    background = false,
  ): Observable<ApiDeckBuilderHistory[]> {
    return this.httpClient.get<ApiDeckBuilderHistory[]>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}/history`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, background) },
    )
  }

  getDeckBuilderImport(type: string, url: string): Observable<ApiDeckBuilder> {
    return this.httpClient.post<ApiDeckBuilder>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${type}/import`,
      url,
      { context: this.repeatablePostContext() },
    )
  }

  importDeckFromText(text: string): Observable<ApiDeckBuilder> {
    return this.httpClient.post<ApiDeckBuilder>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/text/import`,
      text,
      {
        headers: { 'Content-Type': 'text/plain' },
        context: this.repeatablePostContext(),
      },
    )
  }

  restoreDeckBuilder(id: string): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}/restore`,
      {},
    )
  }

  saveDeckBuilder(deck: ApiDeckBuilder): Observable<ApiDeckBuilder> {
    return this.httpClient.post<ApiDeckBuilder>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}`,
      deck,
      {
        context:
          deck.id && !deck.tagLabel ? this.repeatablePostContext() : undefined,
      },
    )
  }

  getSuggestedCards(cards: ApiCard[]): Observable<ApiSuggestedCardsResponse> {
    return this.httpClient.post<ApiSuggestedCardsResponse>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/suggested-cards`,
      { cards },
      { context: this.repeatablePostContext() },
    )
  }

  getDeckBuilderArchetype(
    deck: ApiDeckBuilder,
  ): Observable<Pick<
    ApiDeckArchetype,
    'id' | 'name' | 'icon' | 'type'
  > | null> {
    return this.httpClient.post<Pick<
      ApiDeckArchetype,
      'id' | 'name' | 'icon' | 'type'
    > | null>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/archetype`,
      deck,
      { context: this.repeatablePostContext() },
    )
  }

  updateCollectionTracker(
    id: string,
    collectionTracker: boolean,
  ): Observable<boolean> {
    return this.httpClient.patch<boolean>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}`,
      {},
      { params: { collectionTracker } },
    )
  }

  canPublishDeck(id: string): Observable<boolean> {
    return this.httpClient.get<boolean>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}/publishable`,
    )
  }

  setDeckVisibility(id: string, published: boolean): Observable<boolean> {
    return this.httpClient.put<boolean>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}/visibility`,
      published,
    )
  }

  deleteDeckBuilder(id: string, permanent: boolean): Observable<boolean> {
    return this.httpClient.delete<boolean>(
      `${environment.api.baseUrl}${this.userDeckBuilderPath}/${id}`,
      { params: { permanent } },
    )
  }

  sendError(message: string): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.errorPath}`,
      message,
    )
  }

  getCardToday(): Observable<ApiCardToday> {
    return this.httpClient.get<ApiCardToday>(
      `${environment.api.baseUrl}${this.cardTodayPath}`,
    )
  }

  getChangelog(): Observable<ApiChangelog[]> {
    return this.httpClient.get<ApiChangelog[]>(
      `${environment.api.baseUrl}${this.changelogPath}`,
    )
  }

  getSets(): Observable<ApiSet[]> {
    return this.httpClient.get<ApiSet[]>(
      `${environment.api.baseUrl}${this.setsPath}`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, true) },
    )
  }

  getSetLastUpdate(): Observable<ApiSet> {
    return this.httpClient.get<ApiSet>(
      `${environment.api.baseUrl}${this.setsPath}/lastUpdate`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, true) },
    )
  }

  getCardInfo(cardId: number): Observable<ApiCardInfo> {
    return this.httpClient.get<ApiCardInfo>(
      `${environment.api.baseUrl}/cards/${cardId}/info`,
      { context: new HttpContext().set(BACKGROUND_REFRESH, true) },
    )
  }

  getCardShops(cardId: number, showAll: boolean): Observable<ApiShop[]> {
    const params = new HttpParams().set('showAll', showAll)
    return this.httpClient.get<ApiShop[]>(
      `${environment.api.baseUrl}/cards/${cardId}/shops`,
      { params },
    )
  }

  getInStockCardIds(platform: string): Observable<number[]> {
    return this.httpClient.get<number[]>(
      `${environment.api.baseUrl}${this.cardShopsPath}/${encodeURIComponent(platform)}/in-stock-card-ids`,
    )
  }

  shoppingOptimize(
    request: ApiShoppingOptimizeRequest,
  ): Observable<ApiShoppingOptimizeResponse> {
    return this.httpClient.post<ApiShoppingOptimizeResponse>(
      `${environment.api.baseUrl}${this.shoppingOptimizePath}`,
      request,
      { context: this.repeatablePostContext() },
    )
  }

  getUserDeckTags(): Observable<string[]> {
    return this.httpClient.get<string[]>(
      `${environment.api.baseUrl}/user/decks/tags`,
    )
  }

  getDeckTags(): Observable<string[]> {
    return this.httpClient.get<string[]>(
      `${environment.api.baseUrl}${this.deckTagsPath}`,
    )
  }

  getDeckHome(): Observable<ApiHome> {
    return this.httpClient.get<ApiHome>(
      `${environment.api.baseUrl}${this.deckHomePath}`,
    )
  }

  getLimitedFormats(): Observable<ApiDeckLimitedFormat[]> {
    return this.httpClient.get<ApiDeckLimitedFormat[]>(
      `${environment.api.baseUrl}${this.limitedFormatsPath}`,
    )
  }

  getNotifications(page = 0, limit = 50): Observable<ApiUserNotification[]> {
    return this.httpClient.get<ApiUserNotification[]>(
      `${environment.api.baseUrl}${this.userNotificationsPath}?page=${page}&limit=${limit}`,
    )
  }

  getNotificationUnreadCount(): Observable<number> {
    return this.httpClient.get<number>(
      `${environment.api.baseUrl}${this.userNotificationsPath}/unreadCount`,
    )
  }

  readNotification(id: number): Observable<unknown> {
    return this.httpClient.post<unknown>(
      `${environment.api.baseUrl}${this.userNotificationsPath}/${id}/markAsRead`,
      {},
      { context: this.repeatablePostContext() },
    )
  }

  readAllNotification(): Observable<unknown> {
    return this.httpClient.post<unknown>(
      `${environment.api.baseUrl}${this.userNotificationsPath}/markAsRead`,
      {},
      { context: this.repeatablePostContext() },
    )
  }

  getPushConfig(): Observable<ApiPushConfig> {
    return this.httpClient.get<ApiPushConfig>(
      `${environment.api.baseUrl}${this.userPushNotificationsPath}/config`,
    )
  }

  registerPushSubscription(
    subscription: ApiPushSubscription,
  ): Observable<void> {
    return this.httpClient.put<void>(
      `${environment.api.baseUrl}${this.userPushNotificationsPath}/subscription`,
      subscription,
    )
  }

  unregisterPushSubscription(endpoint: string): Observable<void> {
    return this.httpClient.delete<void>(
      `${environment.api.baseUrl}${this.userPushNotificationsPath}/subscription`,
      { body: { endpoint } },
    )
  }
  userRefresh(): Observable<ApiUser> {
    return this.httpClient.get<ApiUser>(
      `${environment.api.baseUrl}${this.userRefreshPath}`,
    )
  }

  getStatistics(year: number, type: string): Observable<ApiYearStatistic> {
    return this.httpClient.get<ApiYearStatistic>(
      `${environment.api.baseUrl}/statistics?year=${year}&type=${type}`,
    )
  }

  getHistoricTagStatistics(type: string): Observable<ApiHistoricStatistic[]> {
    return this.httpClient.get<ApiHistoricStatistic[]>(
      `${environment.api.baseUrl}/statistics/tags?type=${type}`,
    )
  }

  getHistoricDisciplineStatistics(
    type: string,
  ): Observable<ApiHistoricStatistic[]> {
    return this.httpClient.get<ApiHistoricStatistic[]>(
      `${environment.api.baseUrl}/statistics/disciplines?type=${type}`,
    )
  }

  getHistoricClanStatistics(type: string): Observable<ApiHistoricStatistic[]> {
    return this.httpClient.get<ApiHistoricStatistic[]>(
      `${environment.api.baseUrl}/statistics/clans?type=${type}`,
    )
  }

  getExportDeck(id: string, type: string): Observable<string> {
    return this.httpClient.get<string>(
      `${environment.api.baseUrl}${this.deckDetailPath}${id}/export?type=${type}`,
      { responseType: 'text' as 'json' },
    )
  }

  generateProxy(request: ApiProxy): Observable<Blob> {
    return this.httpClient.post(
      `${environment.api.baseUrl}${this.proxyPath}`,
      request,
      {
        responseType: 'blob',
        context: this.repeatablePostContext(),
      },
    )
  }

  getProxyOptions(ids: number[]): Observable<ApiProxyCardOption[]> {
    return this.httpClient.get<ApiProxyCardOption[]>(
      `${environment.api.baseUrl}${this.proxyOptionsPath}${ids}`,
    )
  }

  getCardCollectionStats(
    id: number,
    summary: boolean,
  ): Observable<ApiCollectionCardStats> {
    return this.httpClient.get<ApiCollectionCardStats>(
      `${environment.api.baseUrl}/user/collections/cards/${id}/stats?summary=${summary}`,
    )
  }

  getCardCollectionStatsBulk(
    cardIds: number[],
    summary: boolean,
  ): Observable<ApiCollectionCardStats[]> {
    return this.httpClient.post<ApiCollectionCardStats[]>(
      `${environment.api.baseUrl}/user/collections/cards/stats`,
      { cardIds, summary },
      { context: new HttpContext().set(RETRY_REPEATABLE_POST, true) },
    )
  }

  getAllDeckArchetypes(metaType: MetaType): Observable<ApiDeckArchetype[]> {
    let httpParams = new HttpParams()
    httpParams = httpParams.set('metaType', metaType)
    return this.httpClient.get<ApiDeckArchetype[]>(
      `${environment.api.baseUrl}${this.deckArchetypePath}`,
      { params: httpParams },
    )
  }

  getSuggestionDeckArchetypes(): Observable<ApiDeckArchetype[]> {
    return this.httpClient.get<ApiDeckArchetype[]>(
      `${environment.api.baseUrl}${this.deckArchetypePath}/suggestions`,
    )
  }

  getDeckArchetype(
    id: number,
    metaType?: MetaType,
  ): Observable<ApiDeckArchetype> {
    let params = new HttpParams()
    if (metaType) {
      params = params.set('metaType', metaType)
    }
    return this.httpClient.get<ApiDeckArchetype>(
      `${environment.api.baseUrl}${this.deckArchetypePath}/${id}`,
      { params },
    )
  }

  getDeckArchetypeByDeck(deckId: string): Observable<ApiDeckArchetype> {
    return this.httpClient.get<ApiDeckArchetype>(
      `${environment.api.baseUrl}${this.deckArchetypePath}/deck/${deckId}`,
    )
  }

  createDeckArchetype(
    archetype: ApiDeckArchetype,
  ): Observable<ApiDeckArchetype> {
    return this.httpClient.post<ApiDeckArchetype>(
      `${environment.api.baseUrl}${this.deckArchetypePath}`,
      archetype,
    )
  }

  updateDeckArchetype(
    archetype: ApiDeckArchetype,
  ): Observable<ApiDeckArchetype> {
    return this.httpClient.put<ApiDeckArchetype>(
      `${environment.api.baseUrl}${this.deckArchetypePath}/${archetype.id}`,
      archetype,
    )
  }

  deleteDeckArchetype(id: number): Observable<void> {
    return this.httpClient.delete<void>(
      `${environment.api.baseUrl}${this.deckArchetypePath}/${id}`,
    )
  }

  getFeatureFlags(): Observable<ApiFeatureFlag[]> {
    return this.httpClient.get<ApiFeatureFlag[]>(
      `${environment.api.baseUrl}${this.featureFlagPath}`,
    )
  }

  updateFeatureFlag(
    key: string,
    value: FeatureFlagValue,
  ): Observable<ApiFeatureFlag> {
    return this.httpClient.put<ApiFeatureFlag>(
      `${environment.api.baseUrl}${this.adminPath}/feature-flags/${key}`,
      { value },
    )
  }

  userFollow(user: string, follow: boolean): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${environment.api.baseUrl}${this.userFollowPath}`,
      {
        user,
        follow,
      },
      { context: this.repeatablePostContext() },
    )
  }

  isUserFollowing(user: string): Observable<boolean> {
    return this.httpClient.get<boolean>(
      `${environment.api.baseUrl}${this.userFollowPath}/${user}`,
    )
  }

  getPublicUser(username: string): Observable<ApiPublicUser> {
    return this.httpClient.get<ApiPublicUser>(
      `${environment.api.baseUrl}${this.publicUserPath}/${username}`,
    )
  }

  getPublicUserAchievements(
    username: string,
  ): Observable<ApiAchievementFamily[]> {
    return this.httpClient.get<ApiAchievementFamily[]>(
      `${environment.api.baseUrl}${this.publicUserPath}/${username}/achievements`,
    )
  }

  getArchonStatus(): Observable<ApiArchonStatus> {
    return this.httpClient.get<ApiArchonStatus>(
      `${environment.api.baseUrl}/user/archon`,
      {
        context: new HttpContext().set(BACKGROUND_REFRESH, true),
      },
    )
  }

  connectArchon(): Observable<ApiArchonAuthorization> {
    return this.httpClient.post<ApiArchonAuthorization>(
      `${environment.api.baseUrl}/user/archon/connect`,
      {},
    )
  }

  completeArchon(callback: ApiArchonCallback): Observable<ApiArchonStatus> {
    return this.httpClient.post<ApiArchonStatus>(
      `${environment.api.baseUrl}/user/archon/complete`,
      callback,
    )
  }

  disconnectArchon(): Observable<void> {
    return this.httpClient.delete<void>(
      `${environment.api.baseUrl}/user/archon`,
    )
  }

  getUserTournamentDecks(
    username: string,
    offset = 0,
    limit = 6,
  ): Observable<ApiDecks> {
    return this.httpClient.get<ApiDecks>(
      `${environment.api.baseUrl}${this.publicUserPath}/${encodeURIComponent(username)}/tournament-decks`,
      {
        params: new HttpParams().set('offset', offset).set('limit', limit),
        context: new HttpContext().set(BACKGROUND_REFRESH, true),
      },
    )
  }

  getMyAchievements(): Observable<ApiAchievementFamily[]> {
    return this.httpClient.get<ApiAchievementFamily[]>(
      `${environment.api.baseUrl}/user/achievements`,
    )
  }

  getUserTopMonth(): Observable<ApiUserTopMonth[]> {
    return this.httpClient.get<ApiUserTopMonth[]>(
      `${environment.api.baseUrl}${this.publicUserTopMonthPath}`,
    )
  }

  search(query: string): Observable<ApiSearchResponse> {
    const params = new HttpParams().set('query', query)
    return this.httpClient.get<ApiSearchResponse>(
      `${environment.api.baseUrl}/search`,
      { params },
    )
  }

  private repeatablePostContext(): HttpContext {
    return new HttpContext().set(RETRY_REPEATABLE_POST, true)
  }
}
