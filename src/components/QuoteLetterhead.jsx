const FALLBACK = {
  name: 'Civitech India Pvt Ltd',
  email: 'civitechin@gmail.com',
  phone: '+91 9840098890 / 8056013267 | Ph: 044-2660 2359',
  address: '#7, Inner Circular Road, Near JJ Indoor Stadium, Kilpauk Garden, Chennai - 600 010.',
  website: 'https://www.civitechindia.net/',
  logo: 'https://www.civitechindia.net/img/logo.jpg',
};

export function resolveCompany(company = {}) {
  return {
    name: company.name || FALLBACK.name,
    email: company.email || FALLBACK.email,
    phone: company.phone || FALLBACK.phone,
    address: company.address || FALLBACK.address,
    website: company.website || FALLBACK.website,
    gstin: company.gstin || '',
    logo: company.logo || FALLBACK.logo,
  };
}

/** Company logo on top; contact details listed below. */
export default function QuoteLetterhead({ company, meta, className = '', showName = false }) {
  const c = resolveCompany(company);

  return (
    <header className={`qs-letterhead ${className}`.trim()}>
      <div className="qs-top">
        <div className="qs-brand-block">
          <img
            className="qs-logo"
            src={c.logo}
            alt={c.name}
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK.logo) e.currentTarget.src = FALLBACK.logo;
            }}
          />
        </div>
        {meta}
      </div>

      <div className="qs-company">
        {showName && <div className="qs-brand">{c.name}</div>}
        {c.address && <div>{c.address}</div>}
        {(c.email || c.phone) && (
          <div>
            {c.email && <span>Email: {c.email}</span>}
            {c.email && c.phone && <span className="qs-sep"> · </span>}
            {c.phone && <span>Mobile: {c.phone}</span>}
          </div>
        )}
        {c.gstin && <div>GSTIN: {c.gstin}</div>}
        {c.website && <div>{c.website}</div>}
      </div>
    </header>
  );
}
