import crypto from 'crypto';

export interface PayFastCheckoutPayload {
  redirect_url: string;
  form_fields: Record<string, string>;
}

export interface PayFastIpnVerification {
  validSignature: boolean;
  basketId: string;
  errCode: string;
  providerTxnRef: string;
  reportedAmountPkr: number | null;
  outcome: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED';
  cardLast4?: string;
  cardBrand?: string;
  errorReason?: string;
}

export interface ProviderRefundResult {
  configured: boolean;
  succeeded: boolean;
  providerRefundRef?: string;
  error?: string;
  attempts: number;
}

export function isPayFastConfigured(): boolean {
  return Boolean(
    process.env.PAYFAST_MERCHANT_ID?.trim() &&
      process.env.PAYFAST_SECURED_KEY?.trim() &&
      process.env.PAYFAST_TOKEN_URL?.trim() &&
      process.env.PAYFAST_CHECKOUT_URL?.trim()
  );
}

export async function createPayFastCheckoutSession(params: {
  orderReference: string;
  gatewaySessionId: string;
  amountPkr: number;
  customerEmail?: string;
  customerMobile: string;
  customerName: string;
  itemName: string;
  appOrigin: string;
}): Promise<PayFastCheckoutPayload> {
  const merchantId = process.env.PAYFAST_MERCHANT_ID!.trim();
  const securedKey = process.env.PAYFAST_SECURED_KEY!.trim();
  const tokenUrl = process.env.PAYFAST_TOKEN_URL!.trim();
  const checkoutUrl = process.env.PAYFAST_CHECKOUT_URL!.trim();
  const txAmt = params.amountPkr.toFixed(2);

  const tokenBody = new URLSearchParams({
    MERCHANT_ID: merchantId,
    SECURED_KEY: securedKey,
    BASKET_ID: params.orderReference,
    TXNAMT: txAmt,
    CURRENCY_CODE: 'PKR',
  });

  const tokenRes = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString(),
  });

  if (!tokenRes.ok) {
    throw new Error(`PayFast GetAccessToken failed with HTTP ${tokenRes.status}.`);
  }

  const tokenJson = (await tokenRes.json()) as { ACCESS_TOKEN?: string; token?: string; error?: string };
  const accessToken = (tokenJson.ACCESS_TOKEN || tokenJson.token || '').trim();
  if (!accessToken) {
    throw new Error(tokenJson.error || 'PayFast GetAccessToken did not return ACCESS_TOKEN.');
  }

  const origin = params.appOrigin.replace(/\/$/, '');
  return {
    redirect_url: checkoutUrl,
    form_fields: {
      CURRENCY_CODE: 'PKR',
      MERCHANT_ID: merchantId,
      MERCHANT_NAME: 'NeonFit Gym Store',
      TOKEN: accessToken,
      BASKET_ID: params.orderReference,
      TXNAMT: txAmt,
      ORDER_DATE: new Date().toISOString().slice(0, 10),
      SUCCESS_URL: `${origin}/?order_ref=${encodeURIComponent(params.orderReference)}&pf_status=return`,
      FAILURE_URL: `${origin}/?order_ref=${encodeURIComponent(params.orderReference)}&pf_status=failure`,
      CHECKOUT_URL: `${origin}/api/payments/payfast/ipn`,
      CUSTOMER_EMAIL_ADDRESS: params.customerEmail || 'orders@neonfit.pk',
      CUSTOMER_MOBILE_NO: params.customerMobile,
      SIGNATURE: params.gatewaySessionId,
      VERSION: 'NEONFIT-1.0',
      TXNDESC: params.itemName.slice(0, 120),
      PROCCODE: '00',
      TRAN_TYPE: 'ECOMM_PURCHASE',
    },
  };
}

export function verifyPayFastIpn(
  payload: Record<string, unknown>,
  expectedAmountPkr: number
): PayFastIpnVerification {
  const merchantId = (process.env.PAYFAST_MERCHANT_ID || '').trim();
  const securedKey = (process.env.PAYFAST_SECURED_KEY || '').trim();

  const basketId = String(payload.basket_id ?? payload.BASKET_ID ?? '').trim();
  const errCode = String(payload.err_code ?? payload.ERR_CODE ?? '').trim();
  const receivedHash = String(payload.validation_hash ?? payload.VALIDATION_HASH ?? '')
    .trim()
    .toLowerCase();
  const providerTxnRef = String(
    payload.transaction_id ?? payload.TRANSACTION_ID ?? payload.pf_payment_id ?? ''
  ).trim();
  const rawAmt = payload.transaction_amount ?? payload.TRANSACTION_AMOUNT ?? payload.TXNAMT;
  const reportedAmountPkr = rawAmt !== undefined && rawAmt !== '' ? Number(rawAmt) : null;

  if (!merchantId || !securedKey || !basketId || !errCode || !receivedHash) {
    return {
      validSignature: false,
      basketId,
      errCode,
      providerTxnRef,
      reportedAmountPkr,
      outcome: 'DECLINED',
      errorReason: 'Missing mandatory PayFast IPN verification parameters.',
    };
  }

  const rawString = `${basketId}|${securedKey}|${merchantId}|${errCode}`;
  const expectedHash = crypto.createHash('sha256').update(rawString, 'utf8').digest('hex').toLowerCase();

  const recBuf = Buffer.from(receivedHash, 'utf8');
  const expBuf = Buffer.from(expectedHash, 'utf8');
  const hashMatches = recBuf.length === expBuf.length && crypto.timingSafeEqual(recBuf, expBuf);

  if (!hashMatches) {
    return {
      validSignature: false,
      basketId,
      errCode,
      providerTxnRef,
      reportedAmountPkr,
      outcome: 'DECLINED',
      errorReason: 'Invalid PayFast validation_hash signature.',
    };
  }

  if (
    reportedAmountPkr !== null &&
    (Number.isNaN(reportedAmountPkr) || Math.abs(reportedAmountPkr - expectedAmountPkr) >= 0.01)
  ) {
    return {
      validSignature: false,
      basketId,
      errCode,
      providerTxnRef,
      reportedAmountPkr,
      outcome: 'DECLINED',
      errorReason: 'PayFast IPN transaction amount mismatch.',
    };
  }

  const isSuccess = errCode === '000' && Boolean(providerTxnRef);
  const lowerMsg = String(payload.err_msg ?? payload.ERR_MSG ?? '').toLowerCase();
  const outcome: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED' = isSuccess
    ? 'AUTHORIZED'
    : lowerMsg.includes('cancel')
      ? 'CANCELLED'
      : 'DECLINED';

  const pan = String(payload.PaymentName ?? payload.card_number ?? '');
  const last4Match = pan.match(/(\d{4})$/);
  const rawBrand = String(payload.card_brand ?? payload.PaymentType ?? '').trim();

  return {
    validSignature: true,
    basketId,
    errCode,
    providerTxnRef: providerTxnRef || (outcome === 'CANCELLED' ? `CANC-${basketId}` : `DECL-${basketId}`),
    reportedAmountPkr,
    outcome,
    cardLast4: last4Match ? last4Match[1] : undefined,
    cardBrand: ['Visa', 'Mastercard', 'PayPak', 'UnionPay'].includes(rawBrand) ? rawBrand : undefined,
  };
}

export async function executeProviderRefund(params: {
  idempotencyKey: string;
  orderReference: string;
  providerTxnRef: string;
  amountPkr: number;
  reason: string;
}): Promise<ProviderRefundResult> {
  const refundUrl = (process.env.PAYFAST_REFUND_URL || '').trim();
  const merchantId = (process.env.PAYFAST_MERCHANT_ID || '').trim();
  const securedKey = (process.env.PAYFAST_SECURED_KEY || '').trim();
  const tokenUrl = (process.env.PAYFAST_TOKEN_URL || '').trim();

  if (!refundUrl || !merchantId || !securedKey) {
    return {
      configured: false,
      succeeded: false,
      attempts: 0,
      error:
        'PAYFAST_REFUND_URL is not configured. Reconcile manually via PayFast Merchant Portal (apps.pf.com.pk) and resolve in Admin Reconciliations.',
    };
  }

  const maxAttempts = 3;
  let lastError = 'Unknown refund gateway error.';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      let bearerToken = '';
      if (tokenUrl) {
        const tokRes = await fetch(tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            MERCHANT_ID: merchantId,
            SECURED_KEY: securedKey,
            BASKET_ID: params.orderReference,
            TXNAMT: params.amountPkr.toFixed(2),
            CURRENCY_CODE: 'PKR',
          }).toString(),
        });
        if (tokRes.ok) {
          const tokData = (await tokRes.json()) as { ACCESS_TOKEN?: string; token?: string };
          bearerToken = (tokData.ACCESS_TOKEN || tokData.token || '').trim();
        }
      }

      const refundSig = crypto
        .createHash('sha256')
        .update(`${params.orderReference}|${params.providerTxnRef}|${securedKey}|${merchantId}`, 'utf8')
        .digest('hex');

      const res = await fetch(refundUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': params.idempotencyKey,
          ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        },
        body: JSON.stringify({
          merchant_id: merchantId,
          basket_id: params.orderReference,
          transaction_id: params.providerTxnRef,
          refund_amount: params.amountPkr.toFixed(2),
          currency_code: 'PKR',
          reason: params.reason.slice(0, 200),
          idempotency_key: params.idempotencyKey,
          validation_hash: refundSig,
        }),
      });

      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        // Non-JSON response body
      }

      const errCode = String(json.err_code ?? json.code ?? '').trim();
      if (res.ok && (!errCode || errCode === '00' || errCode === '000' || json.success === true)) {
        const ref = String(
          json.refund_id ?? json.refund_transaction_id ?? json.transaction_id ?? params.providerTxnRef
        ).trim();
        return { configured: true, succeeded: true, providerRefundRef: ref, attempts: attempt };
      }

      lastError = `HTTP ${res.status}: ${String(json.err_msg || json.message || text.slice(0, 200))}`;
      if (res.status >= 400 && res.status < 500) {
        return { configured: true, succeeded: false, attempts: attempt, error: lastError };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error during provider refund.';
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }

  return { configured: true, succeeded: false, attempts: maxAttempts, error: lastError };
}
