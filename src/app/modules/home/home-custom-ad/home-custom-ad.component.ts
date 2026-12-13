import { AsyncPipe } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  inject,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { AdSenseComponent } from '@shared/components/ad-sense/ad-sense.component'
import { AuthQuery } from '@state/auth/auth.query'
import { ApiDataService } from '@services'
import { NgxGoogleAnalyticsModule } from 'ngx-google-analytics'
import {
  catchError,
  distinctUntilChanged,
  of,
  startWith,
  switchMap,
} from 'rxjs'

@Component({
  selector: 'app-home-custom-ad',
  templateUrl: './home-custom-ad.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AsyncPipe,
    AdSenseComponent,
    TranslocoPipe,
    NgxGoogleAnalyticsModule,
  ],
})
export class HomeCustomAdComponent {
  private readonly api = inject(ApiDataService)
  private readonly authQuery = inject(AuthQuery)

  @Input() adClient!: string
  @Input() adSlot!: string
  @Input() adFormat!: string
  @Input() fullWidthResponsive!: string

  readonly banners$ = this.authQuery.selectSupporter().pipe(
    distinctUntilChanged(),
    switchMap((supporter) =>
      supporter
        ? of(null)
        : this.api.getHomeBanners().pipe(
            startWith(null),
            catchError(() => of([])),
          ),
    ),
  )
}
