# Paystack setup

Without `PAYSTACK_SECRET_KEY` the platform runs on the free plan only, and says so on the billing page.

1. In the Paystack dashboard, copy the **test** secret key into `PAYSTACK_SECRET_KEY`.
2. Create one Paystack plan for each paid plan, with the **same** amount, currency and interval. Copy each `PLN_…` code into Administration > Plans.
3. Set the webhook URL to `https://your-domain/api/webhooks/paystack`. For local work, expose port 3000 with a tunnel.
4. Buy a plan with a Paystack test card. The billing page should show it as active, and Administration > Payments should list it.
5. Repeat with live keys and live plans. Test and live plan codes differ.

## How a payment is confirmed

A plan is never activated by the browser returning from checkout. The server asks Paystack about the transaction and compares reference, amount and currency with its own record. Webhooks must carry a valid HMAC-SHA512 signature, and repeated deliveries are ignored.

| Event | Effect |
| --- | --- |
| `charge.success` | Verified with Paystack, then the plan is activated |
| `subscription.create` | Links the Paystack subscription |
| `invoice.update` | Records a renewal and extends the period |
| `invoice.payment_failed` | Past due |
| `subscription.not_renew`, `subscription.disable` | Ends after the paid period |

An organization keeps a paid plan until the period ends, then moves to the free limits. Its files are kept, but it cannot add more while over the limits.

Changing a price in Administration does not change what Paystack charges. Create a new Paystack plan and replace the code.
