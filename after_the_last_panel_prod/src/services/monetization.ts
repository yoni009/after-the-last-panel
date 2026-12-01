export class MonetizationService {
  private act2CheckoutUrl = import.meta.env.VITE_CHECKOUT_ACT2_URL as string | undefined;
  private supporterCheckoutUrl = import.meta.env.VITE_CHECKOUT_SUPPORTER_URL as string | undefined;
  private waitlistEndpoint = import.meta.env.VITE_WAITLIST_ENDPOINT as string | undefined;

  get hasCheckoutConfigured(): boolean {
    return Boolean(this.act2CheckoutUrl || this.supporterCheckoutUrl);
  }

  openCheckout(product: 'act2' | 'supporter'): boolean {
    const url = product === 'act2' ? this.act2CheckoutUrl : this.supporterCheckoutUrl;
    if (!url) return false;
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }

  async joinWaitlist(email: string, endingChosen: string | null): Promise<{ ok: boolean; mode: 'remote' | 'local' }> {
    if (this.waitlistEndpoint) {
      try {
        const res = await fetch(this.waitlistEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, endingChosen, timestamp: new Date().toISOString() })
        });
        if (res.ok) return { ok: true, mode: 'remote' };
      } catch {
        // Fall through to local queue
      }
    }
    try {
      const existing = JSON.parse(localStorage.getItem('atlp_waitlist_local') || '[]') as Array<{ email: string; endingChosen: string | null }>;
      existing.push({ email, endingChosen });
      localStorage.setItem('atlp_waitlist_local', JSON.stringify(existing));
    } catch {}
    return { ok: true, mode: 'local' };
  }
}

export const monetization = new MonetizationService();
