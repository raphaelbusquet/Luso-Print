import { formatPrice } from '../../lib/formatPrice'
import { FunkoFamilyModal } from './FunkoFamilyModal'
import { translate as t } from '../../i18n/translate'
import { PetFrameModal } from './PetFrameModal'
import { ProductOverlay } from './ProductOverlay'
import { NatalProducts } from '../sections/NatalProducts'
import { NatalOrnamentos } from '../sections/NatalOrnamentos'
import { NatalMiniArvore } from '../sections/NatalMiniArvore'
import { NatalPortaRetrato } from '../sections/NatalPortaRetrato'
import { NatalArvoreVela } from '../sections/NatalArvoreVela'
import { NatalPlaca } from '../sections/NatalPlaca'
import { NatalPresepio } from '../sections/NatalPresepio'
import { NATAL_BOLAS, NATAL_ORNAMENTOS, NATAL_ARVORE_VELA, NATAL_PLACA, NATAL_PRESEPIO } from '../../data/natal'
import { useState, useEffect, useRef } from 'react'
import { useFavorites } from '../../context/FavoritesContext'
import { useCart } from '../../context/CartContext'
import { UNIVERSOS } from '../../data'
import { useIsMobile } from '../../hooks/useIsMobile'
import { VISUAL_COLORS } from '../../data/shop'
import type { ShopProduct } from '../../data/shop'
import { useMaterials } from '../../context/MaterialsContext'
import { colorBg, isLight } from '../../lib/colorSwatch'
import { supabase } from '../../lib/supabase'

const COLOR_HEX: Record<string, string> = Object.fromEntries(VISUAL_COLORS.map(c => [c.name, c.hex]))

type Props = {
  product: ShopProduct | null
  onClose: () => void
}

const TAG_COLOR: Record<string, string> = {
  'NOVO':            'var(--terracotta)',
  'PERSONALIZÁVEL':  'var(--ink)',
  'EDIÇÃO LIMITADA': 'var(--olive)',
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.5"
    >
      <path d="M12 21s-7-4.5-9-9.5C1.5 7 5 4 8 4c2 0 3 1 4 2 1-1 2-2 4-2 3 0 6.5 3 5 7.5-2 5-9 9.5-9 9.5z" />
    </svg>
  )
}

const NOME_IDS = new Set(['bebes-bubble-layers', 'bebes-letreiro-mesa-daniel', 'bebes-heitor-dino', 'bebes-cecilia', 'bebes-arco-iris', 'bebes-escrita-sophia', 'bebes-porta-maternidade'])

const IDADES = ['Bebé (0–2)', 'Pequenino (3–6)', 'Criança (7–12)', 'Adolescente (13+)']

function FamilyConfig({ value, onChange }: {
  value: { pai: boolean; mae: boolean; criancas: string[] }
  onChange: (v: { pai: boolean; mae: boolean; criancas: string[] }) => void
}) {
  const toggle = (key: 'pai' | 'mae') => onChange({ ...value, [key]: !value[key] })
  const setCriancas = (n: number) => {
    const arr = value.criancas.slice(0, n)
    while (arr.length < n) arr.push(IDADES[2])
    onChange({ ...value, criancas: arr })
  }
  const setIdade = (i: number, v: string) => {
    const arr = [...value.criancas]; arr[i] = v
    onChange({ ...value, criancas: arr })
  }
  const btnStyle = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px', borderRadius: 999, fontSize: 11,
    letterSpacing: '0.14em', textTransform: 'uppercase' as const,
    cursor: 'pointer', transition: 'all 160ms',
    background: active ? 'var(--ink)' : 'transparent',
    color: active ? '#fff' : 'var(--ink-soft)',
    border: active ? '1px solid var(--ink)' : '1px solid var(--rule)',
  })
  const nothingConfigured = !value.pai && !value.mae && value.criancas.length === 0

  return (
    <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 14, marginBottom: 14 }}>
      <div style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 10 }}>{t("Configuração da família")}</div>

      {t(nothingConfigured && (
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 8,
          background: 'rgba(201,130,110,0.10)', border: '1px solid rgba(201,130,110,0.3)',
          borderRadius: 6, padding: '10px 12px', marginBottom: 12,
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--terracotta)" strokeWidth="2" style={{ flexShrink: 0, marginTop: 1 }}>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span style={{ fontSize: 11, color: 'var(--terracotta)', lineHeight: 1.5 }}>{t("Escolha os membros da família antes de adicionar ao cesto.")}</span>
        </div>
      ))}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <button style={btnStyle(value.pai)} onClick={() => toggle('pai')}>{t("Pai")}</button>
        <button style={btnStyle(value.mae)} onClick={() => toggle('mae')}>{t("Mãe")}</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: 'var(--ink-soft)', letterSpacing: '0.08em' }}>{t("Crianças")}</span>
        <button onClick={() => setCriancas(Math.max(0, value.criancas.length - 1))}
          style={{ width: 26, height: 26, border: '1px solid var(--rule)', borderRadius: '3px 0 0 3px', background: 'transparent', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink)' }}>{t("−")}</button>
        <span style={{ width: 28, textAlign: 'center', fontSize: 13 }}>{t(value.criancas.length)}</span>
        <button onClick={() => setCriancas(value.criancas.length + 1)}
          style={{ width: 26, height: 26, border: '1px solid var(--rule)', borderRadius: '0 3px 3px 0', background: 'transparent', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink)' }}>{t("+")}</button>
      </div>
      {t(value.criancas.map((idade, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--ink-mute)', minWidth: 60 }}>{t("Criança ")}{t(i + 1)}</span>
          <select value={idade} onChange={e => setIdade(i, e.target.value)}
            style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--rule)', borderRadius: 4, fontSize: 11, background: 'var(--paper)', color: 'var(--ink)', outline: 'none' }}>
            {t(IDADES.map(op => <option key={op} value={op}>{t(op)}</option>))}
          </select>
        </div>
      )))}
    </div>
  )
}


const NATAL_DETAILS: Record<string, () => JSX.Element> = {
  [NATAL_BOLAS.id]: NatalProducts,
  [NATAL_ORNAMENTOS.id]: NatalOrnamentos,
  'natal-mini-arvore': NatalMiniArvore,
  'natal-porta-retrato-arvore': NatalPortaRetrato,
  [NATAL_ARVORE_VELA.id]: NatalArvoreVela,
  [NATAL_PLACA.id]: NatalPlaca,
  [NATAL_PRESEPIO.id]: NatalPresepio,
}

export function ProductModal({ product: p, onClose }: Props) {
  const { isFav, toggle } = useFavorites()
  const { addItem, items } = useCart()
  const { isColorAvailable, colors } = useMaterials()
  const colorHex = (name: string) => colors.find(c => c.name === name)?.hex ?? COLOR_HEX[name] ?? '#C8B89A'
  const isMobile = useIsMobile()
  const [activeImg, setActiveImg] = useState(0)
  const [qty, setQty] = useState(1)
  const [qtyModified, setQtyModified] = useState(false)
  const [familyConfig, setFamilyConfig] = useState({ pai: false, mae: false, criancas: [] as string[] })
  const [childName, setChildName] = useState('')
  const [bubbleStyle, setBubbleStyle] = useState<'simple' | 'themed'>('simple')
  const [customTheme, setCustomTheme] = useState('')
  const [selectedColor, setSelectedColor] = useState<string>('')
  const [secondColor, setSecondColor] = useState('')
  const isTrevoKit = p?.id === 'sala-bandeja-trevo'
  const [notifyState, setNotifyState] = useState<'idle' | 'open' | 'sending' | 'done'>('idle')
  const [notifyEmail, setNotifyEmail] = useState('')
  const swipeStartX = useRef<number | null>(null)

  const isFamilyProduct = p?.id === 'familia-estatua-familia' || p?.id === 'familia-estatua-fams2'
  const isNameProduct = p ? NOME_IDS.has(p.id) : false
  const familyNotConfigured = isFamilyProduct && !familyConfig.pai && !familyConfig.mae && familyConfig.criancas.length === 0
  const nameNotProvided = isNameProduct && childName.trim() === ''
  const selectedColorOption = p?.colorOptions?.find(c => c.color === selectedColor)
  const secondColorOption = p?.colorOptions?.find(c => c.color === secondColor)
  const colorUnavailable = (selectedColorOption ? !isColorAvailable(selectedColor, selectedColorOption.materials) : false) || (isTrevoKit && secondColorOption ? !isColorAvailable(secondColor, secondColorOption.materials) : false)

  useEffect(() => {
    setActiveImg(0)
    setQty(1)
    setQtyModified(false)
    setFamilyConfig({ pai: true, mae: true, criancas: [] })
    setChildName('')
    setCustomTheme('')
    setBubbleStyle('simple')
    setSelectedColor(p?.colorOptions?.[0]?.color ?? '')
    setSecondColor(p?.colorOptions?.[1]?.color ?? p?.colorOptions?.[0]?.color ?? '')
    setNotifyState('idle')
    setNotifyEmail('')
  }, [p?.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return }
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const total = p?.imgs?.length || 4
      if (e.key === 'ArrowRight') setActiveImg(i => (i + 1) % total)
      if (e.key === 'ArrowLeft') setActiveImg(i => (i + total - 1) % total)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, p?.imgs?.length])

  useEffect(() => {
    if (p?.universoId === 'pets' || p?.id === 'familia-funko') return
    if (p) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [p])

  if (!p) return null

  if (p.id === 'familia-funko') return <FunkoFamilyModal key={p.id} product={p} onClose={onClose} />

  // Natal: cada produto tem o seu detalhe próprio (cores, packs, tamanhos), aberto na mesma janela.
  const NatalDetail = p.universoId === 'natal' ? NATAL_DETAILS[p.id] : undefined
  if (NatalDetail) return (
    <ProductOverlay key={p.id} title={t(p.name)} onClose={onClose}>
      <div className="natal-product-detail"><NatalDetail /></div>
    </ProductOverlay>
  )

  if (p.universoId === 'pets') return <PetFrameModal key={p.id} product={p} onClose={onClose} />

  if (p.comingSoon || p.quoteOnly) return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(43,39,34,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div role="dialog" aria-modal="true" aria-label={t(p.name)} onClick={e => e.stopPropagation()} style={{ position: 'relative', background: 'var(--paper)', padding: 28, width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', borderRadius: 8 }}>
        <button type="button" onClick={onClose} aria-label={t("Fechar")} style={{ position: 'absolute', top: 12, right: 12, cursor: 'pointer', padding: 8 }}>{t("✕")}</button>
        <img src={p.imgs?.[activeImg] ?? p.img} alt={t(p.name)} style={{ display: 'block', width: '100%', maxHeight: 360, objectFit: 'contain' }} />
        {p.imgs && p.imgs.length > 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0 20px' }}>
            {p.imgs.map((src, index) => (
              <button key={src} type="button" onClick={() => setActiveImg(index)} aria-label={t(`Ver fotografia ${index + 1}`)} aria-pressed={activeImg === index} style={{ width: 64, padding: 3, background: 'transparent', cursor: 'pointer', border: `1px solid ${activeImg === index ? 'var(--terracotta)' : 'var(--rule)'}`, borderRadius: 4 }}>
                <img src={src} alt="" style={{ display: 'block', width: '100%', aspectRatio: '1/1', objectFit: 'contain' }} />
              </button>
            ))}
          </div>
        )}
        <span className="kicker">{t(p.universoId === 'pets' ? 'PETS' : 'FAMÍLIA')}{t(" · PERSONALIZÁVEL")}</span>
        <h2 className="serif" style={{ fontWeight: 400, fontSize: 34 }}>{t(p.name)}</h2>
        <p style={{ color: 'var(--ink-soft)', lineHeight: 1.7 }}>{t(p.description)}</p>
        {t(p.quoteOnly ? (
          <a href={`https://wa.me/351928419522?text=${encodeURIComponent(`Olá! Gostaria de saber mais sobre ${p.name}, para cão ou gato.`)}`} target="_blank" rel="noopener noreferrer" className="btn btn-solid">{t("Pedir informações →")}</a>
        ) : <p style={{ fontSize: 13, color: 'var(--ink-mute)' }}>{t(p.imgs?.length ? "Opções e preço disponíveis em breve." : "Fotografias, opções e preço disponíveis em breve.")}</p>)}
      </div>
    </div>
  )

  const isBubble = p.id === 'bebes-bubble-layers'
  const regularUnitPrice = isBubble && bubbleStyle === 'themed' ? p.price + 15 : p.price
  const unitPrice = regularUnitPrice
  const fav = isFav(p.id)
  const inCart = items.some(i => i.productId === p.id)
  const btnDisabled = inCart && !qtyModified
  const needsValidation = !inCart || qtyModified
  const addBlocked = colorUnavailable || (needsValidation && (familyNotConfigured || nameNotProvided))
  const universo = UNIVERSOS.find(u => u.id === p.universoId)
  const photos = p.imgs ?? [p.img, p.img, p.img, p.img]

  const handleAdd = () => {
    if (addBlocked || btnDisabled) return
    let note: string | undefined
    if (isFamilyProduct) {
      const membros = [
        familyConfig.pai && 'Pai',
        familyConfig.mae && 'Mãe',
        ...familyConfig.criancas.map((id, i) => `Criança ${i + 1}: ${id}`),
      ].filter(Boolean).join(' · ')
      note = membros || undefined
    }
    if (isNameProduct && childName.trim()) {
      note = `Nome: ${childName.trim()}`
    }
    if (isBubble) {
      note = `${note} · Versão: ${bubbleStyle === 'themed' ? 'Tema personalizado (+€15)' : 'Escrita simples — valor dependente do nome, a confirmar'}`
    }
    if (isBubble && bubbleStyle === 'themed' && customTheme.trim()) {
      note = `${note ? `${note} · ` : ''}Tema e cores: ${customTheme.trim()}`
    }
    if (selectedColor && p.colorOptions && p.colorOptions.length > 1) {
      const colors = isTrevoKit ? `Kit com 2 bandejas · Bandeja 1: ${selectedColor} · Bandeja 2: ${secondColor}` : `Cor: ${selectedColor}`
      note = note ? `${note} · ${colors}` : colors
    }
    addItem({ name: p.name, price: regularUnitPrice, img: p.img, productId: p.id, note }, qty)
    setQtyModified(false)
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 300,
          background: 'rgba(43,39,34,0.55)',
          backdropFilter: 'blur(6px)',
          animation: 'lp-fadein 200ms ease',
        }}
      />

      {/* Modal — outer div handles centering, inner handles animation */}
      <div style={{
        position: 'fixed', zIndex: 301,
        top: isMobile ? 0 : '50%',
        left: isMobile ? 0 : '50%',
        right: isMobile ? 0 : undefined,
        bottom: isMobile ? 0 : undefined,
        transform: isMobile ? 'none' : 'translate(-50%, -50%)',
        width: isMobile ? '100%' : 'min(960px, 96vw)',
        height: isMobile ? '100%' : 'min(600px, 92vh)',
      }}>
      <div style={{
        width: '100%', height: '100%',
        background: 'var(--paper)',
        borderRadius: isMobile ? 0 : 6,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        boxShadow: '0 32px 80px -12px rgba(43,39,34,0.35)',
        animation: 'modal-in 260ms cubic-bezier(.2,.7,.2,1)',
      }}>

        {/* Left — photos */}
        <div style={{ width: isMobile ? '100%' : '54%', flexShrink: 0, display: 'flex', flexDirection: 'column', background: 'var(--linen)', ...(isMobile ? { height: '42%', flexShrink: 0 } : {}) }}>
          {/* Main photo */}
          <div
            style={{ flex: 1, position: 'relative', overflow: 'hidden' }}
            onTouchStart={e => { swipeStartX.current = e.touches[0].clientX }}
            onTouchEnd={e => {
              if (swipeStartX.current === null) return
              const dx = e.changedTouches[0].clientX - swipeStartX.current
              swipeStartX.current = null
              if (Math.abs(dx) < 40) return
              const total = photos.length
              if (dx < 0) setActiveImg(i => (i + 1) % total)
              else setActiveImg(i => (i - 1 + total) % total)
            }}
          >
            {t(photos.map((img, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute', inset: 0,
                  background: `url(${img}) center/${p.id === 'sala-trio-serena' ? 'contain' : 'cover'} no-repeat`,
                  opacity: activeImg === i ? 1 : 0,
                  transition: 'opacity 220ms ease',
                  pointerEvents: 'none',
                }}
              />
            )))}

            {/* Dot indicators — mobile only */}
            {t(isMobile && photos.length > 1 && (
              <div style={{
                position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)',
                display: 'flex', gap: 6, zIndex: 2,
              }}>
                {t(photos.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    style={{
                      width: activeImg === i ? 20 : 7, height: 7,
                      borderRadius: 999, padding: 0, border: 'none', cursor: 'pointer',
                      background: activeImg === i ? 'var(--ink)' : 'rgba(43,39,34,0.3)',
                      transition: 'all 220ms ease',
                    }}
                  />
                )))}
              </div>
            ))}
          </div>

          {/* Thumbnails — desktop only */}
          {t(!isMobile && (
          <div style={{
            display: 'flex', gap: 6, padding: '8px 10px',
            background: 'rgba(43,39,34,0.04)',
            borderTop: '1px solid var(--rule)',
          }}>
            {t(photos.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveImg(i)}
                style={{
                  width: 52, height: 52, flexShrink: 0,
                  background: `url(${img}) center/cover no-repeat, var(--linen)`,
                  border: activeImg === i ? '2px solid var(--ink)' : '2px solid transparent',
                  borderRadius: 3, cursor: 'pointer', padding: 0,
                  transition: 'border-color 160ms',
                  outline: 'none',
                }}
                aria-label={t(`Foto ${i + 1}`)}
              />
            )))}
          </div>
          ))}
        </div>

        {/* Right — info */}
        <div style={{
          flex: 1, padding: isMobile ? '16px 20px 24px' : '24px 30px', overflowY: 'auto',
          display: 'flex', flexDirection: 'column',
        }}>
          {/* Close */}
          <button
            onClick={onClose}
            style={{
              position: 'absolute', top: 16, right: 16,
              width: 36, height: 36, borderRadius: '50%',
              background: 'var(--linen)', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--ink-soft)', fontSize: 20, lineHeight: 1,
              transition: 'background 160ms',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--rule)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--linen)')}
            aria-label={t("Fechar")}
          >{t("×")}</button>

          {/* Breadcrumb */}
          <div style={{ fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 12 }}>
            {t(universo?.nome ?? 'Loja')}
          </div>

          {/* Name */}
          <h2 className="serif" style={{ margin: '0 0 4px', fontSize: 'clamp(24px, 2.8vw, 34px)', fontWeight: 400, lineHeight: 1.05 }}>
            {t(p.name)}
          </h2>

          {/* Price + tag inline */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '8px 0 20px' }}>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 26, color: 'var(--ink)' }}>{t(isBubble && bubbleStyle === 'simple' ? 'Desde ' : '')}{formatPrice(regularUnitPrice)}</div>
            {t(p.tag && (
              <span style={{
                background: TAG_COLOR[p.tag] ?? 'rgba(43,39,34,0.55)',
                color: '#fff', fontSize: 9, letterSpacing: '0.26em',
                textTransform: 'uppercase', padding: '4px 10px', borderRadius: 999,
              }}>
                {t(p.tag)}
              </span>
            ))}
          </div>

          {t(p.description && (
            <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--ink-soft)', margin: '0 0 20px' }}>
              {t(p.description)}
            </p>
          ))}

          {t(isBubble && (
            <fieldset style={{ border: '1px solid var(--rule)', borderRadius: 4, padding: 14, margin: '0 0 20px' }}>
              <legend style={{ fontSize: 12 }}>{t("Escolha a versão")}</legend>
              {t((['simple', 'themed'] as const).map(option => (
                <label key={option} style={{ display: 'flex', gap: 8, marginBottom: 10, fontSize: 14, cursor: 'pointer' }}>
                  <input type="radio" name="bubble-style" checked={bubbleStyle === option} onChange={() => { setBubbleStyle(option); setQtyModified(true) }} />
                  {t(option === 'simple' ? 'Escrita simples — a partir de €30' : 'Com tema personalizado — €45 (+€15)')}
                </label>
              )))}
              <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--ink-soft)' }}>{t("O valor da escrita simples depende do nome da criança e será confirmado antes de finalizar a encomenda. A versão com tema personalizado custa €45.")}</p>
            </fieldset>
          ))}

          {/* Color picker */}
          {t(p.colorOptions && p.colorOptions.length > 1 && (isTrevoKit ? [0, 1] : [0]).map(colorIndex => (

            <div key={colorIndex} style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 10 }}>
                {t(isTrevoKit ? `Cor da bandeja ${colorIndex + 1}` : 'Cor')}{t(" — ")}<span style={{ textTransform: 'capitalize', letterSpacing: '0.04em', color: 'var(--ink-soft)' }}>{t(colorIndex === 0 ? selectedColor : secondColor)}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {t(p.colorOptions!.map(c => {
                  const hex = colorHex(c.color)
                  const isActive = (colorIndex === 0 ? selectedColor : secondColor) === c.color
                  const avail = isColorAvailable(c.color, c.materials)
                  return (
                    <button
                      key={c.color}
                      onClick={() => { if (colorIndex === 0) setSelectedColor(c.color); else setSecondColor(c.color); setQtyModified(true); setNotifyState('idle'); setNotifyEmail('') }}
                      title={t(avail ? c.color : `${c.color} — indisponível`)}
                      style={{
                        width: 28, height: 28, borderRadius: '50%',
                        background: colorBg(hex),
                        outline: isActive ? '2px solid var(--ink)' : '2px solid transparent',
                        outlineOffset: 2,
                        border: isLight(hex) ? '1px solid rgba(43,39,34,0.18)' : 'none',
                        cursor: 'pointer',
                        padding: 0,
                        transition: 'outline 160ms, opacity 160ms',
                        boxShadow: '0 1px 3px rgba(43,39,34,0.10)',
                        opacity: avail ? 1 : 0.35,
                        position: 'relative',
                      }}
                      aria-label={t(isTrevoKit ? `Bandeja ${colorIndex + 1}: ${c.color}` : c.color)}
                      aria-pressed={isActive}
                    />
                  )
                }))}
              </div>
            </div>
          )))}

          {/* Details list */}
          <div style={{ borderTop: '1px solid var(--rule)', marginBottom: 20 }}>
            {t([
              ['Material', 'PLA Matte'],
              ['Acabamento', 'Lixado suave'],
              ['Entrega', '5–10 dias úteis'],
            ].map(([label, val]) => (
              <div key={label} style={{
                display: 'flex', justifyContent: 'space-between',
                padding: '8px 0', borderBottom: '1px solid var(--rule)',
                fontSize: 12,
              }}>
                <span style={{ color: 'var(--ink-mute)', letterSpacing: '0.06em' }}>{t(label)}</span>
                <span style={{ color: 'var(--ink)' }}>{t(val)}</span>
              </div>
            )))}
          </div>

          {/* Name field for personalizable products */}
          {t(isNameProduct && (
            <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 10 }}>{t("Nome da criança")}</div>
              <input
                type="text"
                value={childName}
                onChange={e => { setChildName(e.target.value); setQtyModified(true) }}
                placeholder={t("Ex: Heitor, Maria, João…")}
                style={{
                  width: '100%', padding: '10px 14px',
                  border: '1px solid var(--rule)', borderRadius: 4,
                  fontSize: 13, color: 'var(--ink)', background: 'var(--paper)',
                  fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
                  transition: 'border-color 160ms',
                }}
                onFocus={e => (e.currentTarget.style.borderColor = 'var(--terracotta)')}
                onBlur={e => (e.currentTarget.style.borderColor = 'var(--rule)')}
              />
              {t(nameNotProvided && needsValidation && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  marginTop: 8, fontSize: 11, color: 'var(--terracotta)', lineHeight: 1.4,
                }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>{t("Indique o nome antes de adicionar ao cesto.")}</div>
              ))}
            </div>
          ))}

          {t(isBubble && bubbleStyle === 'themed' && (
            <label style={{ display: 'block', marginBottom: 20, fontSize: 12, color: 'var(--ink-soft)' }}>{t("Tema e cores desejados")}<textarea
                value={customTheme}
                onChange={e => { setCustomTheme(e.target.value); setQtyModified(true) }}
                placeholder={t("Ex.: fazendinha em verde e bege, unicórnio em tons pastel, princesas…")}
                rows={3}
                style={{ display: 'block', width: '100%', marginTop: 8, padding: '10px 14px', border: '1px solid var(--rule)', borderRadius: 4, fontFamily: 'inherit', fontSize: 13, color: 'var(--ink)', background: 'var(--paper)', resize: 'vertical' }}
              />
            </label>
          ))}

          {/* Family configurator */}
          {t(isFamilyProduct && (
            <FamilyConfig value={familyConfig} onChange={v => { setFamilyConfig(v); setQtyModified(true) }} />
          ))}

          {/* Actions */}
          <div style={{ marginTop: 'auto' }}>
            {t(!isFamilyProduct && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                <span style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--ink-mute)' }}>{t("Quantidade")}</span>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <button
                    onClick={() => { setQty(q => Math.max(1, q - 1)); setQtyModified(true) }}
                    style={{
                      width: 30, height: 30, border: '1px solid var(--rule)',
                      borderRadius: '3px 0 0 3px', background: 'transparent',
                      cursor: 'pointer', color: 'var(--ink)', fontSize: 16,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >{t("−")}</button>
                  <div style={{
                    width: 40, height: 30, border: '1px solid var(--rule)',
                    borderLeft: 'none', borderRight: 'none',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, color: 'var(--ink)',
                  }}>
                    {t(qty)}
                  </div>
                  <button
                    onClick={() => { setQty(q => q + 1); setQtyModified(true) }}
                    style={{
                      width: 30, height: 30, border: '1px solid var(--rule)',
                      borderRadius: '0 3px 3px 0', background: 'transparent',
                      cursor: 'pointer', color: 'var(--ink)', fontSize: 16,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >{t("+")}</button>
                </div>
                {t(qty > 1 && (
                  <span style={{ fontSize: 13, color: 'var(--ink-mute)', fontFamily: 'var(--serif)', fontStyle: 'italic' }}>{t("€")}{t((unitPrice * qty).toFixed(2).replace('.00', ''))}{t(" total")}</span>
                ))}
              </div>
            ))}
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                {t(colorUnavailable ? (
                  notifyState === 'done' ? (
                    <div style={{
                      flex: 1, padding: '15px 20px', borderRadius: 999,
                      background: 'rgba(60,160,80,0.08)', border: '1px solid rgba(60,160,80,0.3)',
                      fontSize: 11, letterSpacing: '0.16em', color: 'rgb(50,140,70)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>{t("Notificação registada ✓")}</div>
                  ) : notifyState === 'open' || notifyState === 'sending' ? (
                    <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                      <input
                        type="email"
                        value={notifyEmail}
                        onChange={e => setNotifyEmail(e.target.value)}
                        onKeyDown={async e => {
                          if (e.key === 'Escape') { setNotifyState('idle'); return }
                          if (e.key === 'Enter' && notifyEmail.trim() && selectedColorOption) {
                            setNotifyState('sending')
                            for (const mat of selectedColorOption.materials) {
                              await supabase.from('stock_notifications').insert({ email: notifyEmail.trim(), material: mat, color: selectedColor, product_id: p.id, product_name: p.name })
                            }
                            setNotifyState('done')
                          }
                        }}
                        placeholder={t("O seu email")}
                        autoFocus
                        style={{
                          flex: 1, padding: '0 16px', height: 52,
                          border: '1px solid var(--rule)', borderRadius: 999,
                          fontSize: 13, color: 'var(--ink)', background: 'var(--paper)',
                          fontFamily: 'inherit', outline: 'none',
                        }}
                        onFocus={e => (e.currentTarget.style.borderColor = 'var(--terracotta)')}
                        onBlur={e => (e.currentTarget.style.borderColor = 'var(--rule)')}
                      />
                      <button
                        onClick={async () => {
                          if (!notifyEmail.trim() || !selectedColorOption) return
                          setNotifyState('sending')
                          for (const mat of selectedColorOption.materials) {
                            await supabase.from('stock_notifications').insert({ email: notifyEmail.trim(), material: mat, color: selectedColor, product_id: p.id, product_name: p.name })
                          }
                          setNotifyState('done')
                        }}
                        disabled={notifyState === 'sending' || !notifyEmail.trim()}
                        style={{
                          padding: '0 20px', height: 52, flexShrink: 0,
                          background: 'var(--ink)', color: '#fff',
                          border: 'none', borderRadius: 999, cursor: 'pointer',
                          fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
                          fontFamily: 'inherit',
                        }}
                      >
                        {t(notifyState === 'sending' ? '…' : 'OK')}
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                      <button
                        disabled
                        style={{
                          flex: 1, padding: '15px 20px', whiteSpace: 'nowrap',
                          background: 'var(--rule)', color: 'var(--ink-mute)', border: 'none',
                          cursor: 'not-allowed', borderRadius: 999,
                          fontSize: 11, letterSpacing: '0.22em', textTransform: 'uppercase',
                          fontFamily: 'inherit',
                        }}
                      >{t("Cor sem stock")}</button>
                      <button
                        onClick={() => setNotifyState('open')}
                        style={{
                          padding: '0 16px', height: 52, flexShrink: 0,
                          background: 'transparent', border: '1px solid var(--rule)',
                          borderRadius: 999, cursor: 'pointer',
                          fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase',
                          color: 'var(--ink-soft)', fontFamily: 'inherit', whiteSpace: 'nowrap',
                          transition: 'border-color 160ms, color 160ms',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--ink)'; e.currentTarget.style.color = 'var(--ink)' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--rule)'; e.currentTarget.style.color = 'var(--ink-soft)' }}
                      >{t("Notificar")}</button>
                    </div>
                  )
                ) : (
                  <button
                    onClick={handleAdd}
                    disabled={addBlocked}
                    style={{
                      width: '100%', padding: '15px 20px',
                      background: addBlocked ? 'var(--rule)' : btnDisabled ? 'var(--terracotta)' : 'var(--ink)',
                      color: addBlocked ? 'var(--ink-mute)' : '#fff', border: 'none',
                      cursor: addBlocked || btnDisabled ? 'default' : 'pointer',
                      borderRadius: 999,
                      fontSize: 11, letterSpacing: '0.22em', textTransform: 'uppercase',
                      fontFamily: 'inherit',
                      transition: 'background 200ms ease',
                    }}
                  >
                    {t(btnDisabled ? 'No cesto ✓' : `Adicionar ao cesto — €${unitPrice * qty}`)}
                  </button>
                ))}
              </div>
              <button
                onClick={() => toggle(p.id)}
                style={{
                  width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
                  background: fav ? 'var(--ink)' : 'transparent',
                  border: fav ? 'none' : '1px solid var(--rule)',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: fav ? '#fff' : 'var(--ink)',
                  transition: 'all 180ms ease',
                }}
                onMouseEnter={e => {
                  if (!fav) (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--ink)'
                }}
                onMouseLeave={e => {
                  if (!fav) (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--rule)'
                }}
                aria-label={t(fav ? 'Remover dos favoritos' : 'Guardar nos favoritos')}
              >
                <HeartIcon filled={fav} />
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </>
  )
}
