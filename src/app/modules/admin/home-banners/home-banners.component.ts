import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco'
import { ApiAdminHomeBanner } from '@models'
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy'
import { ApiDataService, ToastService } from '@services'

const bannerUrl = /^(?:https?:\/\/[^\s/]+[^\s]*|\/(?!\/)[^\s]*)$/i
const countryList = /^\s*[a-z]{2}(?:\s*,\s*[a-z]{2})*\s*$/i

@UntilDestroy()
@Component({
  selector: 'app-home-banners',
  imports: [ReactiveFormsModule, TranslocoDirective],
  templateUrl: './home-banners.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeBannersComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable
  private readonly api = inject(ApiDataService)
  private readonly toast = inject(ToastService)
  private readonly transloco = inject(TranslocoService)

  readonly banners = this.fb.array<ReturnType<typeof this.bannerForm>>([])
  readonly state = signal<'loading' | 'ready' | 'error' | 'saving'>('loading')
  readonly saveError = signal(false)

  ngOnInit() {
    this.load()
  }

  load() {
    this.state.set('loading')
    this.api
      .getAdminHomeBanners()
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (rows) => {
          this.banners.clear()
          for (const row of rows) this.banners.push(this.bannerForm(row))
          this.state.set('ready')
        },
        error: () => this.state.set('error'),
      })
  }

  add() {
    this.banners.push(this.bannerForm())
    this.banners.markAsDirty()
  }

  remove(index: number) {
    this.banners.removeAt(index)
    this.banners.markAsDirty()
  }

  move(index: number, offset: number) {
    const row = this.banners.at(index)
    this.banners.removeAt(index)
    this.banners.insert(index + offset, row)
    this.banners.markAsDirty()
  }

  save() {
    if (
      this.state() !== 'ready' ||
      this.banners.pristine ||
      this.banners.invalid
    )
      return
    const rows = this.banners.getRawValue().map((row) => ({
      ...row,
      name: row.name.trim(),
      url: row.url.trim(),
      image: row.image.trim(),
      imageMobile: row.imageMobile.trim() || null,
      countries: row.countries
        ? [
            ...new Set(
              row.countries
                .split(',')
                .map((country) => country.trim().toUpperCase()),
            ),
          ]
        : [],
    }))
    this.saveError.set(false)
    this.state.set('saving')
    this.api
      .saveAdminHomeBanners(rows)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: () => {
          this.state.set('ready')
          this.banners.markAsPristine()
          this.toast.show(this.transloco.translate('admin.banners.saved'), {
            classname: 'bg-success text-light',
            delay: 3000,
          })
        },
        error: () => {
          this.state.set('ready')
          this.saveError.set(true)
        },
      })
  }

  private bannerForm(row?: ApiAdminHomeBanner) {
    return this.fb.group({
      name: [
        row?.name ?? '',
        [
          Validators.required,
          Validators.pattern(/\S/),
          Validators.maxLength(150),
        ],
      ],
      active: row?.active ?? true,
      url: [
        row?.url ?? '',
        [Validators.required, Validators.pattern(bannerUrl)],
      ],
      image: [
        row?.image ?? '',
        [Validators.required, Validators.pattern(bannerUrl)],
      ],
      imageMobile: [row?.imageMobile ?? '', Validators.pattern(bannerUrl)],
      countries: [
        row?.countries.join(', ') ?? '',
        Validators.pattern(countryList),
      ],
    })
  }
}
