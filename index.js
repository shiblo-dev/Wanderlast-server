import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import "dotenv/config";
import cors from "cors";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
app.use(cors());
app.use(express.json());
const port = 5000;

const client = new MongoClient(process.env.DB_URL);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}
const dbClient = await connectToMongoDB();
const db = dbClient.db("wanderlast");
const destinationsCollection = db.collection("destinations");
const bookingCollection = db.collection("bookings");

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).send({ msg: "Unauthorized!" });
  }
  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).send({ msg: "Unauthorized!" });
  }

  const JWKS = createRemoteJWKSet(
    new URL(`${process.env.CLIENT_URL}/api/auth/jwks`),
  );

  try {
    const { payload } = await jwtVerify(token, JWKS);
    next();
  } catch (error) {
    return res.status(500).send({ msg: "Server Error!" });
  }
};

app.get("/", (req, res) => {
  res.send("Hello World!");
});
app.get("/destination", async (req, res) => {
  const result = await destinationsCollection.find({}).toArray();
  res.send(result);
});
app.post("/add-destination", verifyToken, async (req, res) => {
  const data = req.body;
  const result = await destinationsCollection.insertOne(data);
  res.send(result);
});
app.patch("/update-destination/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    // 1. ID valid কিনা চেক
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid destination ID" });
    }

    // 2. _id বদলানো বন্ধ করা
    const { _id, ...data } = req.body;

    // 3. খালি body চেক
    if (Object.keys(data).length === 0) {
      return res.status(400).send({ message: "No data provided to update" });
    }

    const result = await destinationsCollection.updateOne(
      { _id: new ObjectId(id) }, // ✅ ObjectId-তে convert
      { $set: data },
    );

    // 4. document পাওয়া গেছে কিনা চেক
    if (result.matchedCount === 0) {
      return res.status(404).send({ message: "Destination not found" });
    }

    res.send(result);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Failed to update destination" });
  }
});
app.delete("/delete-destination/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid destination ID" });
    }
    const result = await destinationsCollection.deleteOne({
      _id: new ObjectId(id),
    });
    if (result.deletedCount === 0) {
      return res.status(404).send({ message: "Destination not found" });
    }
    res.send(result);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Failed to delete destination" });
  }
});

app.post("/booking", verifyToken, async (req, res) => {
  const data = req.body;
  const result = await bookingCollection.insertOne(data);
  res.send(result);
});

app.get("/my-bookings/:email", verifyToken, async (req, res) => {
  const { email } = req.params;
  const result = await bookingCollection.find({ email: email }).toArray();
  res.send(result);
});

app.delete("/my-bookings/:id", verifyToken, async (req, res) => {
  const { id } = req.params;
  const result = await bookingCollection.deleteOne({ _id: id });
  res.send(result);
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
export default app;
