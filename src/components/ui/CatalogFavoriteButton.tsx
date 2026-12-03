import { translate as t } from '../../i18n/translate'
import { useFavorites } from '../../context/FavoritesContext'

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.6"
    >
      <path d="M12 21s-7-4.5-9-9.5C1.5 7 5 4 8 4c2 0 3 1 4 2 1-1 2-2 4-2 3 0 6.5 3 5 7.5-2 5-9 9.5-9 9.5z" />
    </svg>
  )
}

export function CatalogFavoriteButton({ id }: { id: string }) {
  const { isFav, toggle } = useFavorites()
  const fav = isFav(id)
  return (
    <button
      type="button"
      onClick={event => { event.stopPropagation(); toggle(id) }}
      aria-pressed={fav}
      style={{
        position: 'absolute', top: 12, right: 12,
        width: 34, height: 34, borderRadius: '50%',
        background: fav ? 'var(--ink)' : 'rgba(255,255,255,0.92)',
        border: 'none', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: fav ? '#fff' : 'var(--ink)',
        transition: 'all 180ms ease',
        boxShadow: '0 2px 8px rgba(43,39,34,0.10)',
      }}
      aria-label={t(fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos')}
    >
      <HeartIcon filled={fav} />
    </button>
  )
}
