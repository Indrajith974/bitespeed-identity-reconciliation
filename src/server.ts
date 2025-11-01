import "dotenv/config";
import express, { Request, Response } from "express";
import { identify } from "./identify";

const app = express();
app.use(express.json());

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post("/identify", async (req: Request, res: Response) => {
  try {
    const { email = null, phoneNumber = null } = req.body ?? {};
    const result = await identify({ email, phoneNumber });
    res.status(200).json(result);
  } catch (err: any) {
    const message = err?.message ?? "Internal Server Error";
    const status = message.includes("must be provided") ? 400 : 500;
    res.status(status).json({ error: message });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${port}`);
});
