import { DeckSnapshot } from '../models/deck-snapshot'

export const SNAPSHOT_MAX_URL = 128 * 1024
export const SNAPSHOT_MAX_BYTES = 256 * 1024
const CLOUDFLARE_MAX_URL = 16 * 1024
const SNAPSHOT_PATH = '/deck/snapshot'
const SNAPSHOT_URL_BASE = 'https://vtesdecks.com'

export function validateSnapshot(value: unknown): DeckSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid snapshot')
  }
  const data = value as Record<string, unknown>
  if (
    typeof data['name'] !== 'string' ||
    typeof data['author'] !== 'string' ||
    typeof data['description'] !== 'string' ||
    !Array.isArray(data['cards']) ||
    data['cards'].length > 2000
  ) {
    throw new Error('Invalid snapshot')
  }
  const seen = new Set<number>()
  let total = 0
  const cards: DeckSnapshot['cards'] = data['cards'].map((pair: unknown) => {
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      !Number.isSafeInteger(pair[0]) ||
      pair[0] <= 0 ||
      !Number.isSafeInteger(pair[1]) ||
      pair[1] < 0 ||
      pair[1] > 1000 ||
      seen.has(pair[0])
    ) {
      throw new Error('Invalid snapshot cards')
    }
    seen.add(pair[0])
    total += pair[1]
    return [pair[0], pair[1]]
  })
  if (total > 10000) {
    throw new Error('Snapshot too large')
  }
  return {
    name: data['name'],
    author: data['author'],
    description: data['description'],
    cards,
  }
}

function prepareSnapshot(value: unknown): DeckSnapshot {
  const snapshot = validateSnapshot(value)
  if (
    new TextEncoder().encode(JSON.stringify(snapshot)).length >
    SNAPSHOT_MAX_BYTES
  ) {
    throw new Error('Snapshot too large')
  }
  return {
    ...snapshot,
    cards: snapshot.cards.filter(([, quantity]) => quantity > 0),
  }
}

/** Returns a relative snapshot URL that share previews can open. */
export function encodeSnapshot(
  snapshot: DeckSnapshot,
  origin = SNAPSHOT_URL_BASE,
): string {
  const data = prepareSnapshot(snapshot)
  const query = new URLSearchParams({
    name: data.name,
    author: data.author,
    description: data.description,
  })
  const metadataSuffix = `?${query.toString().replace(/\+/g, '%20')}`
  const metadataUrlLength = new URL(`${SNAPSHOT_PATH}${metadataSuffix}`, origin)
    .href.length
  if (metadataUrlLength > CLOUDFLARE_MAX_URL) {
    throw new Error('Snapshot too large')
  }
  const cards = data.cards
    .map(([id, quantity]) => `${id}=${quantity}`)
    .join(';')
  const cardsParam = `&cards=${cards}`
  // Sharing clients can percent-encode the card separators when rebuilding the URL.
  const encodedCardsParamLength = `&cards=${encodeURIComponent(cards)}`.length
  const suffix =
    metadataUrlLength + encodedCardsParamLength <= CLOUDFLARE_MAX_URL
      ? `${metadataSuffix}${cardsParam}`
      : `${metadataSuffix}#${cards}`
  if (suffix.length > SNAPSHOT_MAX_URL) {
    throw new Error('Snapshot too large')
  }
  return `${SNAPSHOT_PATH}${suffix}`
}

/** Reads an absolute or relative snapshot URL without fetching it. */
export function decodeSnapshot(link: string): DeckSnapshot {
  const url = new URL(link, SNAPSHOT_URL_BASE)
  if (
    url.pathname !== SNAPSHOT_PATH ||
    url.search.length + url.hash.length > SNAPSHOT_MAX_URL
  ) {
    throw new Error('Invalid snapshot link')
  }
  const encodedCards = url.searchParams.get('cards') ?? url.hash.slice(1)
  const cards =
    encodedCards === ''
      ? []
      : encodedCards.split(';').map((pair) => {
          if (!/^[0-9]+=[0-9]+$/.test(pair)) {
            throw new Error('Invalid snapshot link')
          }
          return pair.split('=').map(Number)
        })
  return prepareSnapshot({
    name: url.searchParams.get('name') ?? '',
    author: url.searchParams.get('author') ?? '',
    description: url.searchParams.get('description') ?? '',
    cards,
  })
}
