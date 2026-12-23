import { DOCUMENT, Injectable, inject } from '@angular/core'
import { Router } from '@angular/router'

@Injectable({
  providedIn: 'root',
})
export class PreviousRouteService {
  private readonly router = inject(Router)
  private readonly document = inject(DOCUMENT)

  public getPreviousUrl(): string {
    const navigation =
      this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
    const previousUrl = navigation?.previousNavigation?.finalUrl
    return previousUrl
      ? this.router.serializeUrl(previousUrl)
      : this.document.referrer || '/'
  }
}
