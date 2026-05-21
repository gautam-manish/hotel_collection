import dotenv from "dotenv";
dotenv.config({ quiet: true });

import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";   // ADD THIS
import path from "path";               // ADD THIS
import connectDB from "./Config/db.js";
import authRoute from "./Routes/authRoutes.js";
import hotelRoute from "./Routes/hotelRoutes.js";
import emailRoute from "./Routes/emailRoutes.js";
import reservationRoute from "./Routes/reservationRoutes.js";
import voucherRoute from "./Routes/voucherRoutes.js";
import invoiceRoute from "./Routes/invoiceRoutes.js";
import cashReceiptRoute from "./Routes/cashReceiptRoutes.js";
import calculatorRoute from "./Routes/calculatorRoutes.js";
import authMiddleware from "./Middleware/authMiddleware.js";
import clientRoutes from "./Routes/clientRoutes.js";
import bookingRoute from "./Routes/bookingRoutes.js";
import sundryRoute from "./Routes/sundryRoutes.js";
import queryRoute from "./Routes/queryRoutes.js";
import salesrecordRoute from "./Routes/salesrecordRoutes.js";
import purchaserecordRoute from "./Routes/purchaserecordRoutes.js";

connectDB();

const app = express();
app.use(cors());
app.use(express.json());


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(__dirname)); // serves HTML, CSS, JS files
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "login.html"));
});
// Public
app.use("/api/auth", authRoute);

// Protected
app.use("/api/hotels", authMiddleware, hotelRoute);
app.use("/api/mail", authMiddleware, emailRoute);
app.use("/api/reservations", authMiddleware, reservationRoute);
app.use("/api/vouchers", authMiddleware, voucherRoute);
app.use("/api/invoices", authMiddleware, invoiceRoute);
app.use("/api/cash-receipts", authMiddleware, cashReceiptRoute);
app.use("/api/calculator", authMiddleware, calculatorRoute);
app.use("/api/clients", clientRoutes);
app.use("/api/bookings", authMiddleware, bookingRoute);
// Register sundry and query routes expected by front-end
app.use("/api/sundry", sundryRoute);
app.use("/api/queries", authMiddleware, queryRoute);
app.use("/api/salesrecords", authMiddleware, salesrecordRoute);
app.use("/api/purchaserecords", authMiddleware, purchaserecordRoute);

app.listen(process.env.PORT, () => {
  console.log("Server running on port " + process.env.PORT);
});
