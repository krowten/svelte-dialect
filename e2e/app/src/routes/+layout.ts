// Prerendered for the static build; the server build turns it off (VITE_PRERENDER=false), because a
// prerendered page is served as a file and never reaches `handle`, so nothing would be negotiated.
export const prerender = import.meta.env.VITE_PRERENDER !== 'false';
