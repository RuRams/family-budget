import type { SupportedCurrency } from '../currency/CurrencyContext'

export function CurrencyFlag({ code }: { code: SupportedCurrency }) {
  if (code === 'RUB') {
    return (
      <svg className="currency-flag" viewBox="0 0 24 18" aria-hidden="true">
        <rect width="24" height="6" fill="#ffffff" />
        <rect y="6" width="24" height="6" fill="#0039a6" />
        <rect y="12" width="24" height="6" fill="#d52b1e" />
      </svg>
    )
  }
  if (code === 'USD') {
    return (
      <svg className="currency-flag" viewBox="0 0 24 18" aria-hidden="true">
        <rect width="24" height="18" fill="#ffffff" />
        <rect y="0" width="24" height="2.6" fill="#b22234" />
        <rect y="5.1" width="24" height="2.6" fill="#b22234" />
        <rect y="10.2" width="24" height="2.6" fill="#b22234" />
        <rect y="15.4" width="24" height="2.6" fill="#b22234" />
        <rect width="11" height="9.6" fill="#3c3b6e" />
        <circle cx="3" cy="2.5" r=".7" fill="#fff" />
        <circle cx="5.5" cy="2.5" r=".7" fill="#fff" />
        <circle cx="8" cy="2.5" r=".7" fill="#fff" />
        <circle cx="4.2" cy="4.8" r=".7" fill="#fff" />
        <circle cx="6.8" cy="4.8" r=".7" fill="#fff" />
        <circle cx="3" cy="7.1" r=".7" fill="#fff" />
        <circle cx="5.5" cy="7.1" r=".7" fill="#fff" />
        <circle cx="8" cy="7.1" r=".7" fill="#fff" />
      </svg>
    )
  }
  if (code === 'EUR') {
    return (
      <svg className="currency-flag" viewBox="0 0 24 18" aria-hidden="true">
        <rect width="24" height="18" fill="#003399" />
        <circle cx="12" cy="4" r=".9" fill="#ffcc00" />
        <circle cx="15" cy="5.1" r=".9" fill="#ffcc00" />
        <circle cx="16.8" cy="7.7" r=".9" fill="#ffcc00" />
        <circle cx="16.8" cy="10.8" r=".9" fill="#ffcc00" />
        <circle cx="15" cy="13.2" r=".9" fill="#ffcc00" />
        <circle cx="12" cy="14.2" r=".9" fill="#ffcc00" />
        <circle cx="9" cy="13.2" r=".9" fill="#ffcc00" />
        <circle cx="7.2" cy="10.8" r=".9" fill="#ffcc00" />
        <circle cx="7.2" cy="7.7" r=".9" fill="#ffcc00" />
        <circle cx="9" cy="5.1" r=".9" fill="#ffcc00" />
      </svg>
    )
  }
  return (
    <svg className="currency-flag" viewBox="0 0 24 18" aria-hidden="true">
      <rect width="24" height="18" fill="#da251d" />
      <polygon points="12,3.4 13.4,7.5 17.7,7.5 14.2,10 15.5,14.1 12,11.6 8.5,14.1 9.8,10 6.3,7.5 10.6,7.5" fill="#ffff00" />
    </svg>
  )
}
