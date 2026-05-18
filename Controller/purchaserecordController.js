// Controller/purchaserecordController.js

import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import PurchaseRecord from "../Model/purchaserecordModel.js";

// ─────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────
const fmt = (n = 0) =>
  Number(n).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const calcClosing = (opening = 0, dr = 0, cr = 0) =>
  Number(opening || 0) + Number(dr || 0) - Number(cr || 0);

// ─────────────────────────────────────────────
// GET ALL PURCHASE RECORDS
// GET /api/purchaserecords
// ─────────────────────────────────────────────
export const getAllPurchaseRecords = async (req, res) => {
  try {
    const { search = "" } = req.query;

    const filter = search
      ? {
          debtorName: {
            $regex: search,
            $options: "i",
          },
        }
      : {};

    const records = await PurchaseRecord.find(filter)
      .sort({ debtorName: 1 });

    return res.status(200).json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (error) {
    console.error("getAllPurchaseRecords error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch purchase records.",
    });
  }
};

// ─────────────────────────────────────────────
// GET SINGLE RECORD
// GET /api/purchaserecords/:id
// ─────────────────────────────────────────────
export const getPurchaseRecordById = async (req, res) => {
  try {
    const record = await PurchaseRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Purchase record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (error) {
    console.error("getPurchaseRecordById error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch record.",
    });
  }
};

// ─────────────────────────────────────────────
// CREATE OR ADD ENTRY
// POST /api/purchaserecords
// ─────────────────────────────────────────────
export const createOrAddToPurchaseRecord = async (req, res) => {
  try {
    const {
      debtorName,
      debtorCompany = "",
      debtorPan = "",
      debtorAddress = "",
      debtorPhone = "",
      debtorEmail = "",
      openingBalance = 0,
      fiscalYear = "",
      transaction,
    } = req.body;

    // ── Validation ──────────────────────────
    if (!debtorName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Debtor name is required.",
      });
    }

    if (!transaction) {
      return res.status(400).json({
        success: false,
        message: "Transaction data is required.",
      });
    }

    if (!transaction.date) {
      return res.status(400).json({
        success: false,
        message: "Transaction date is required.",
      });
    }

    if (!transaction.amount || Number(transaction.amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Transaction amount must be greater than zero.",
      });
    }

    // ── Find Existing ───────────────────────
    let record = await PurchaseRecord.findOne({
      debtorName: debtorName.trim(),
    });

    // ────────────────────────────────────────
    // CREATE NEW RECORD
    // ────────────────────────────────────────
    if (!record) {
      record = new PurchaseRecord({
        debtorName: debtorName.trim(),
        debtorCompany,
        debtorPan,
        debtorAddress,
        debtorPhone,
        debtorEmail,
        openingBalance: Number(openingBalance || 0),
        fiscalYear,
        transactions: [],
      });
    }

    // ── Add Transaction ─────────────────────
    record.transactions.push({
      date: transaction.date || "",
      refNo: transaction.refNo || "",
      clientName: transaction.clientName || "",
      description: transaction.description || "",
      amount: Number(transaction.amount || 0),
      bank: transaction.bank || "",
      type: transaction.type || "cr",
      isOpening: false,
    });

    await record.save();

    return res.status(201).json({
      success: true,
      message: "Purchase entry saved successfully.",
      data: record,
    });
  } catch (error) {
    console.error("createOrAddToPurchaseRecord error:", error);

    // Duplicate debtor unique error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Debtor already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to save purchase record.",
    });
  }
};

// ─────────────────────────────────────────────
// ADD TRANSACTION
// POST /api/purchaserecords/:id/transaction
// ─────────────────────────────────────────────
export const addTransaction = async (req, res) => {
  try {
    const { transaction } = req.body;

    if (!transaction) {
      return res.status(400).json({
        success: false,
        message: "Transaction data is required.",
      });
    }

    if (!transaction.date) {
      return res.status(400).json({
        success: false,
        message: "Transaction date is required.",
      });
    }

    if (!transaction.amount || Number(transaction.amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Transaction amount must be greater than zero.",
      });
    }

    const record = await PurchaseRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Purchase record not found.",
      });
    }

    record.transactions.push({
      date: transaction.date || "",
      refNo: transaction.refNo || "",
      clientName: transaction.clientName || "",
      description: transaction.description || "",
      amount: Number(transaction.amount || 0),
      bank: transaction.bank || "",
      type: transaction.type || "cr",
      isOpening: false,
    });

    await record.save();

    return res.status(200).json({
      success: true,
      message: "Transaction added successfully.",
      data: record,
    });
  } catch (error) {
    console.error("addTransaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add transaction.",
    });
  }
};

// ─────────────────────────────────────────────
// UPDATE PURCHASE RECORD INFO
// PUT /api/purchaserecords/:id
// ─────────────────────────────────────────────
export const updatePurchaseRecord = async (req, res) => {
  try {
    const allowedFields = [
      "debtorCompany",
      "debtorPan",
      "debtorAddress",
      "debtorPhone",
      "debtorEmail",
      "fiscalYear",
      "openingBalance",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const record = await PurchaseRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Purchase record not found.",
      });
    }

    Object.assign(record, updateData);

    // recalculate manually
    record.closingBalance = calcClosing(
      record.openingBalance,
      record.totalDebit,
      record.totalCredit
    );

    await record.save();

    return res.status(200).json({
      success: true,
      message: "Purchase record updated successfully.",
      data: record,
    });
  } catch (error) {
    console.error("updatePurchaseRecord error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update purchase record.",
    });
  }
};

// ─────────────────────────────────────────────
// DELETE PURCHASE RECORD
// DELETE /api/purchaserecords/:id
// ─────────────────────────────────────────────
export const deletePurchaseRecord = async (req, res) => {
  try {
    const record = await PurchaseRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Purchase record not found.",
      });
    }

    await record.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Purchase record deleted successfully.",
    });
  } catch (error) {
    console.error("deletePurchaseRecord error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete purchase record.",
    });
  }
};

// ─────────────────────────────────────────────
// GENERATE LEDGER PDF
// GET /api/purchaserecords/:id/pdf
// ─────────────────────────────────────────────
export const generateLedgerPdf = async (req, res) => {
  try {
    const { from, to } = req.query;

    const record = await PurchaseRecord.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Purchase record not found.",
      });
    }

    let transactions = [...record.transactions];

    // ── Filter Date Range ───────────────────
    if (from) {
      transactions = transactions.filter((t) => t.date >= from);
    }

    if (to) {
      transactions = transactions.filter((t) => t.date <= to);
    }

    // ── Create PDF ──────────────────────────
    const doc = new PDFDocument({
      margin: 40,
      size: "A4",
    });

    const filename = `ledger-${record.debtorName}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    doc.pipe(res);

    // ────────────────────────────────────────
    // HEADER
    // ────────────────────────────────────────
    doc
      .fontSize(20)
      .text("PURCHASE LEDGER REPORT", {
        align: "center",
      });

    doc.moveDown(1);

    doc
      .fontSize(12)
      .text(`Debtor: ${record.debtorName}`);

    if (record.debtorCompany) {
      doc.text(`Company: ${record.debtorCompany}`);
    }

    if (record.debtorPan) {
      doc.text(`PAN/VAT: ${record.debtorPan}`);
    }

    doc.text(`Opening Balance: Rs ${fmt(record.openingBalance)}`);

    doc.moveDown(1);

    // ────────────────────────────────────────
    // TABLE HEADER
    // ────────────────────────────────────────
    const tableTop = doc.y + 10;

    const cols = {
      date: 40,
      ref: 100,
      desc: 180,
      dr: 360,
      cr: 440,
      bal: 510,
    };

    doc
      .fontSize(10)
      .font("Helvetica-Bold");

    doc.text("Date", cols.date, tableTop);
    doc.text("Ref", cols.ref, tableTop);
    doc.text("Description", cols.desc, tableTop);
    doc.text("Debit", cols.dr, tableTop);
    doc.text("Credit", cols.cr, tableTop);
    doc.text("Balance", cols.bal, tableTop);

    doc.moveTo(40, tableTop + 15)
      .lineTo(555, tableTop + 15)
      .stroke();

    // ────────────────────────────────────────
    // ROWS
    // ────────────────────────────────────────
    let y = tableTop + 25;
    let running = record.openingBalance || 0;

    doc.font("Helvetica").fontSize(9);

    // Opening Row
    doc.text("-", cols.date, y);
    doc.text("-", cols.ref, y);
    doc.text("Opening Balance", cols.desc, y);
    doc.text(fmt(record.openingBalance), cols.dr, y);
    doc.text("-", cols.cr, y);
    doc.text(`${fmt(running)} DR`, cols.bal, y);

    y += 22;

    // Transactions
    for (const t of transactions) {
      if (y > 740) {
        doc.addPage();
        y = 50;
      }

      if (t.type === "dr") {
        running += t.amount;
      } else {
        running -= t.amount;
      }

      const balType = running >= 0 ? "DR" : "CR";

      doc.text(t.date || "-", cols.date, y);
      doc.text(t.refNo || "-", cols.ref, y);
      doc.text(
        t.description || "-",
        cols.desc,
        y,
        {
          width: 150,
        }
      );

      doc.text(
        t.type === "dr" ? fmt(t.amount) : "-",
        cols.dr,
        y
      );

      doc.text(
        t.type === "cr" ? fmt(t.amount) : "-",
        cols.cr,
        y
      );

      doc.text(
        `${fmt(Math.abs(running))} ${balType}`,
        cols.bal,
        y
      );

      y += 22;
    }

    // ────────────────────────────────────────
    // FOOTER TOTALS
    // ────────────────────────────────────────
    y += 10;

    doc.moveTo(40, y)
      .lineTo(555, y)
      .stroke();

    y += 10;

    doc.font("Helvetica-Bold");

    doc.text("TOTAL", cols.desc, y);

    doc.text(
      fmt(record.totalDebit),
      cols.dr,
      y
    );

    doc.text(
      fmt(record.totalCredit),
      cols.cr,
      y
    );

    const closingType =
      record.closingBalance >= 0 ? "DR" : "CR";

    doc.text(
      `${fmt(Math.abs(record.closingBalance))} ${closingType}`,
      cols.bal,
      y
    );

    // ────────────────────────────────────────
    // END
    // ────────────────────────────────────────
    doc.end();
  } catch (error) {
    console.error("generateLedgerPdf error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate PDF.",
    });
  }
};