export interface ApiHomeBanner {
  url: string
  image: string
  imageMobile?: string | null
}

export interface ApiAdminHomeBanner extends ApiHomeBanner {
  name: string
  active: boolean
  countries: string[]
}
