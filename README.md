# Sri Balaji Technologies

A static product portfolio and quote request site for Sri Balaji Technologies, Coimbatore. The catalogue and workshop gallery use the original supplied photos.

## Quote requests

Customers select products and quantities and enter their contact information. The Vercel function at `/api/order` validates the submission and sends it to `sribalaji.technologies@yahoo.com` with the customer's email as Reply-To. The site does not collect payments.

In this Vercel project's environment settings, add `RESEND_API_KEY` as a sensitive variable and set `RESEND_FROM_EMAIL` to a sender on a verified Resend domain. Enable both for Preview and Production and redeploy. A delivery failure leaves the customer's request available to retry.
