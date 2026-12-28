// Registered seller details from the Gujranwala Chamber membership
// certificate (M NASIR & SONS ELECTRICAL INDUSTRY). Used as defaults
// wherever shop settings are blank, so the invoice and FBR export show
// them even before the settings are saved in the database. The stylish
// invoice heading stays "Nasir and Sons".
export const SELLER_DEFAULTS = {
  name: 'M NASIR & SONS ELECTRICAL INDUSTRY',
  phone: '',
  address: 'Opp. Kotli Rustam Road, Hafizabad Road, Gujranwala',
  ntn: '26793237',
  strn: '32-77-8763-038-40',
  cnic: '',
  province: 'Punjab',
  software_reg_no: '',
};

const LEGACY_NAMES = ['Bride Home Appliances', 'Nasir and Sons'];

export function withSellerDefaults(shop = {}) {
  const out = { ...SELLER_DEFAULTS };
  for (const [k, v] of Object.entries(shop || {})) {
    if (v !== null && v !== undefined && String(v).trim() !== '') out[k] = v;
  }
  if (LEGACY_NAMES.includes(String(out.name).trim())) out.name = SELLER_DEFAULTS.name;
  return out;
}
