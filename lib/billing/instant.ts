import 'server-only';
/** Temporary owner switch: with PRO_INSTANT_UPGRADE=true, "Upgrade to Pro" activates Pro at once, without payment.
 * Leave it unset (or false) to sell Pro through the verified payment webhook only. */
export const instantUpgradeEnabled=()=>process.env.PRO_INSTANT_UPGRADE==='true';
