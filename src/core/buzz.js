'use strict';

/**
 * Is real interest growing right now? This describes the last hour, nothing
 * more. It never changes the safety verdict and never predicts a price.
 */
function buzz(jupiter) {
  const hour = jupiter?.hour;
  if (!hour || hour.netBuyers === null || hour.price === null) return null;
  const buyers = hour.realBuyers || 0;
  if (buyers >= 15 && hour.netBuyers > 0 && hour.price > 0 && (hour.volume ?? 0) > 0 && (hour.holders ?? 0) >= 0) {
    return { id: 'hot', label: 'Heating up', text: `${buyers.toLocaleString('en-US')} real-looking buyers in the last hour, and trading is picking up. That can turn around in minutes.` };
  }
  if (hour.netBuyers < 0 && (hour.price < -5 || (hour.volume ?? 0) < -30)) {
    return { id: 'cooling', label: 'Cooling down', text: 'More people left than joined in the last hour.' };
  }
  return { id: 'steady', label: 'Steady', text: 'No big rush in or out in the last hour.' };
}

module.exports = { buzz };
