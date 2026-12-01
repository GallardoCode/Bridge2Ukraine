/**
 * NOINDEX=true keeps search engines away (robots meta tag + robots.txt).
 * Set it on the POC subdomain so it never competes with the live site.
 * Read at request time, so the same image works with indexing on or off.
 */
export const isIndexingDisabled = () => process.env.NOINDEX === 'true'
