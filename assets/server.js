// server.js
import express from "express";
import Stripe from "stripe";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-11-20" });

app.use(cors({ origin: ["https://fieldinspectionai.com"], credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// 1) Create Checkout Session
app.post("/create-checkout-session", async (req, res) => {
  try {
    const priceId = process.env.STRIPE_PRICE_ID_PRO; // e.g. price_123
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_creation: "always",
      allow_promotion_codes: true,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: 14, // your trial length
      },
      success_url: "https://fieldinspectionai.com/demo/?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://fieldinspectionai.com/#pricing",
    });
    res.json({ id: session.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Unable to create session" });
  }
});

// 2) Session completion: set a secure cookie
app.get("/session/complete", async (req, res) => {
  try {
    const sessionId = req.query.session_id;
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["customer", "subscription"]
    });
    if (!session?.customer) return res.status(400).send("Invalid session");

    // Minimal “session” — in production, mint a signed JWT
    const token = Buffer.from(
      JSON.stringify({ cid: session.customer, sub: session.customer_email || "user" })
    ).toString("base64url");

    res.cookie("fia_session", token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: true,
      maxAge: 1000 * 60 * 60 * 24 * 30
    });

    // Bounce into the demo/app now logged-in
    res.redirect("https://fieldinspectionai.com/demo/");
  } catch (e) {
    console.error(e);
    res.status(500).send("Failed to complete session");
  }
});

// 3) Stripe webhook (optional but recommended)
app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {
  let event;
  try {
    const sig = req.headers["stripe-signature"];
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Webhook signature verification failed", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Example: react to subscription status
  if (event.type === "checkout.session.completed") {
    // You could provision the account here
  }
  if (event.type === "customer.subscription.deleted") {
    // Revoke access
  }

  res.json({ received: true });
});

app.listen(process.env.PORT || 3000, () => console.log("API up"));
