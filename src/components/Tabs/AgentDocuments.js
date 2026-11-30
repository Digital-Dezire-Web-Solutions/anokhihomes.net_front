import React, { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { FaPhone, FaGlobe, FaEnvelope } from "react-icons/fa6";
import formatDate from "../DateFormate/DateFormate";
import logoLeft from "../../Assets/Logo/ah-logo.png";
import "./AgentDocuments.css";

// ✏️ Put the uploaded design files in  src/Assets/Documents/  with these names
import letterBg from "../../Assets/Documents/welcome-letter-bg.jpg";
import certBg from "../../Assets/Documents/certificate-bg.jpg";
import cardFront from "../../Assets/Documents/idcard-front.png";
import cardBack from "../../Assets/Documents/idcard-back.png";
import thankYou from "../../Assets/Documents/WelcomeLetter-thankyou.png";
import signRanjeet from "../../Assets/Documents/directors-ranjeetkumar.png";
import signDilshad from "../../Assets/Documents/directors-dilshadkareem.png";

const COMPANY = {
  name: "Anokhi Homes Pvt. Ltd.",
  email: "anokhihomesprivetlimited@gmail.com",
  website: "www.anokhihomes.net",
};

// card is drawn at 360 x 612 px (same ratio as the background art, 962 x 1635)
const CARD_W_MM = 54;
const CARD_H_MM = +((CARD_W_MM * 1635) / 962).toFixed(1); // 91.8

// cache-buster so the avatar is re-fetched with CORS headers (needed for PDF capture)
const corsUrl = (url) =>
  url ? `${url}${url.includes("?") ? "&" : "?"}cb=1` : "";

const toCanvas = (el) =>
  html2canvas(el, { scale: 2.5, useCORS: true, backgroundColor: "#ffffff" });

const toJpeg = (canvas) => canvas.toDataURL("image/jpeg", 0.92);

const isRNWebView = () =>
  typeof window !== "undefined" && !!window.ReactNativeWebView;

// type: "DOWNLOAD_PDF" (save / share) or "PRINT_PDF" (native print dialog)
const sendToApp = (pdf, fileName, type = "DOWNLOAD_PDF") => {
  const dataUri = pdf.output("datauristring");
  const base64 = dataUri.split("base64,")[1];
  window.ReactNativeWebView.postMessage(
    JSON.stringify({ type, fileName, base64 }),
  );
};

const AgentDocuments = ({ userData, setAlert, data }) => {
  const [doc, setDoc] = useState("letter");
  const [busy, setBusy] = useState(false);
  const letterRef = useRef(null);
  const frontRef = useRef(null);
  const backRef = useRef(null);
  const certRef = useRef(null);
  const isApproved = userData?.status === "active";

  if (userData?.role !== "agent") return null;

  if (!isApproved) {
    return (
      <div className="card ad-locked">
        Welcome letter and ID card will be available once the associate is
        approved.
      </div>
    );
  }

  const initials = (userData.name || "?")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const designation = userData.designation || "Sales Executive";
  const name = userData.name || "";

  /* ---------- one source of truth for PDF and print ---------- */
  const getLayout = async () => {
    if (doc === "certificate") {
      const c = await toCanvas(certRef.current);
      return {
        orientation: "landscape",
        items: [{ src: toJpeg(c), x: 0, y: 0, w: 297, h: 210 }],
      };
    }

    if (doc === "letter") {
      const c = await toCanvas(letterRef.current);
      return {
        orientation: "portrait",
        items: [{ src: toJpeg(c), x: 0, y: 0, w: 210, h: 297 }],
      };
    }

    const front = await toCanvas(frontRef.current);
    const back = await toCanvas(backRef.current);
    const w = CARD_W_MM;
    const h = CARD_H_MM;
    const gap = 10;
    const x1 = (210 - (w * 2 + gap)) / 2;
    const y = 30;

    return {
      orientation: "portrait",
      items: [
        { src: toJpeg(front), x: x1, y, w, h },
        { src: toJpeg(back), x: x1 + w + gap, y, w, h },
      ],
    };
  };

  const buildPdf = async () => {
    const layout = await getLayout();
    const pdf = new jsPDF({
      unit: "mm",
      format: "a4",
      orientation: layout.orientation,
    });
    layout.items.forEach((i) =>
      pdf.addImage(i.src, "JPEG", i.x, i.y, i.w, i.h),
    );
    return pdf;
  };

  // prints from a hidden frame on THIS page (no new tab)
  const printInPlace = (layout, title) =>
    new Promise((resolve) => {
      const pageW = layout.orientation === "landscape" ? 297 : 210;
      const pageH = layout.orientation === "landscape" ? 210 : 297;

      const iframe = document.createElement("iframe");
      iframe.style.cssText =
        "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
      document.body.appendChild(iframe);

      const d = iframe.contentWindow.document;
      d.open();
      d.write(`<!doctype html><html><head><title>${title}</title><style>
      @page { size: A4 ${layout.orientation}; margin: 0; }
      html, body { margin: 0; padding: 0; }
      .page { position: relative; width: ${pageW}mm; height: ${pageH}mm; overflow: hidden; }
      img { position: absolute; display: block; }
    </style></head><body><div class="page">
      ${layout.items
        .map(
          (i) =>
            `<img src="${i.src}" style="left:${i.x}mm;top:${i.y}mm;width:${i.w}mm;height:${i.h}mm">`,
        )
        .join("")}
    </div></body></html>`);
      d.close();

      const cleanup = () => setTimeout(() => iframe.remove(), 1000);

      Promise.all(
        Array.from(d.images).map((img) =>
          img.complete
            ? null
            : new Promise((r) => {
                img.onload = r;
                img.onerror = r;
              }),
        ),
      ).then(() => {
        const w = iframe.contentWindow;
        w.onafterprint = cleanup;
        setTimeout(cleanup, 120000);
        w.focus();
        w.print();
        resolve();
      });
    });

  const label = {
    letter: "Welcome-Letter",
    card: "ID-Card",
    certificate: "Associate-Certificate",
  }[doc];
  const fileName = `${label}-${userData.referralId}.pdf`;

  const handleDownload = async () => {
    try {
      setBusy(true);
      const pdf = await buildPdf();
      if (isRNWebView()) {
        sendToApp(pdf, fileName);
      } else {
        pdf.save(fileName);
      }
    } catch (err) {
      console.log(err);
      setAlert?.({ message: "Failed to create PDF", status: "Error" });
      setTimeout(() => setAlert?.(null), 3000);
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    try {
      setBusy(true);
      if (isRNWebView()) {
        const pdf = await buildPdf();
        sendToApp(pdf, fileName, "PRINT_PDF");
      } else {
        const layout = await getLayout();
        await printInPlace(layout, fileName);
      }
    } catch (err) {
      console.log(err);
      setAlert?.({ message: "Failed to print", status: "Error" });
      setTimeout(() => setAlert?.(null), 3000);
    } finally {
      setBusy(false);
    }
  };

  const avatar = corsUrl(userData.avatar);

  // shrink the big certificate name for long names
  const certNameSize = name.length > 22 ? 34 : name.length > 16 ? 44 : 58;
  // shrink the card name for long names
  const cardNameSize = name.length > 22 ? 13 : name.length > 16 ? 16 : 20;

  return (
    <div className="ad-wrap">
      <div className="ad-toolbar">
        <div className="ad-tabs">
          <button
            type="button"
            className={doc === "letter" ? "active" : ""}
            onClick={() => setDoc("letter")}
          >
            Welcome Letter
          </button>
          <button
            type="button"
            className={doc === "card" ? "active" : ""}
            onClick={() => setDoc("card")}
          >
            ID Card
          </button>
          <button
            type="button"
            className={doc === "certificate" ? "active" : ""}
            onClick={() => setDoc("certificate")}
          >
            Certificate
          </button>
        </div>

        <div className="ad-actions">
          <button type="button" disabled={busy} onClick={handlePrint}>
            {busy ? "Preparing..." : "Print"}
          </button>
          <button type="button" disabled={busy} onClick={handleDownload}>
            {busy ? "Preparing..." : "Download PDF"}
          </button>
        </div>
      </div>

      <div className="ad-preview">
        {/* ================= WELCOME LETTER ================= */}
        {doc === "letter" && (
          <div className="dl" ref={letterRef}>
            <img className="dl-bg" src={letterBg} alt="" />
            <img className="dl-wm" src={logoLeft} alt="" />

            <div className="dl-title">
              <h2>ANOKHI HOMES PRIVATE LIMITED &amp;</h2>
              <h2>PATLIPUTRA ANOKHI HOMES PRIVATE LIMITED</h2>
            </div>
            <div className="dl-badge">WELCOME LETTER</div>

            <div className="dl-body">
              <p className="dl-to">
                <strong style={{ textTransform: "capitalize" }}>{name}</strong>
                {userData.address && (
                  <>
                    <br />
                    {userData.address}
                  </>
                )}
                <br />
                PHONE: {userData.phone}
              </p>

              <p className="dl-subject">Subject: Welcome to {COMPANY.name}</p>

              <p>Dear {name},</p>

              <p>
                We are delighted to welcome you to the {COMPANY.name} family.
                Thank you for choosing to work with us as an associate. Your
                registration has been approved, and you are now an official
                member of our team.
              </p>

              <p>Your associate details are as follows:</p>

              <table className="dl-table">
                <tbody>
                  <tr>
                    <td>Associate Name</td>
                    <td style={{ textTransform: "capitalize" }}>{name}</td>
                  </tr>
                  <tr>
                    <td>Associate ID</td>
                    <td>{userData.referralId}</td>
                  </tr>
                  <tr>
                    <td>Designation</td>
                    <td>{designation}</td>
                  </tr>
                  <tr>
                    <td>Registered Phone</td>
                    <td>{userData.phone}</td>
                  </tr>
                  <tr>
                    <td>Registered Email</td>
                    <td>{userData.email}</td>
                  </tr>
                  <tr>
                    <td>Date of Joining</td>
                    <td>{formatDate(userData.createdAt)}</td>
                  </tr>
                </tbody>
              </table>

              <p>
                Please keep your Associate ID safe. You will need it to share
                referrals, track your team and follow up on your bookings. You
                can log in to your dashboard at any time to view your leads,
                site visits, bookings and earnings.
              </p>

              <p className="dl-small">
                We expect you to represent {COMPANY.name} with honesty and
                professionalism in every dealing with customers. We look forward
                to a successful journey together and wish you all the best.
              </p>
            </div>

            {/* signatures + thank you */}
            <div className="dl-sign dl-sign-l">
              <img src={signRanjeet} alt="" />
              <i />
              <strong>Authorised Signatory</strong>
              <span>Anokhi Homes Pvt. Ltd.</span>
            </div>
            <img className="dl-thanks" src={thankYou} alt="" />
            <div className="dl-sign dl-sign-r">
              <img src={signDilshad} alt="" />
              <i />
              <strong>Authorised Signatory</strong>
              <span>Patliputra Anokhi Homes Pvt. Ltd.</span>
            </div>

            <div className="dl-contact">
              {data?.contact?.address?.map((item) => (
                <div key={item.title}>
                  <b>{item?.title}</b> - {item?.content}
                </div>
              ))}
              <div className="dl-web">
                {COMPANY.website} | {COMPANY.email}
              </div>
            </div>
          </div>
        )}

        {/* ================= ID CARD ================= */}
        {doc === "card" && (
          <div className="ad-cards">
            {/* ---------- FRONT ---------- */}
            <div className="dc" ref={frontRef}>
              <img className="dc-bg" src={cardFront} alt="" />

              <div className="dc-photo">
                {avatar ? (
                  <img src={avatar} alt="" crossOrigin="anonymous" />
                ) : (
                  <div className="dc-initials">{initials}</div>
                )}
              </div>

              <div className="dc-name" style={{ fontSize: cardNameSize }}>
                {name}
              </div>

              <div className="dc-role">
                <span>{designation}</span>
              </div>
              <div className="dc-refid">
                <span>ID- {userData.referralId}</span>
              </div>

              <div className="dc-sign">
                <img src={signRanjeet} alt="" />
                <small>CMD Signature</small>
              </div>

              <div className="dc-phone">
                {/* <i>
                  <FaPhone />
                </i> */}
                {userData.phone}
              </div>
            </div>

            {/* ---------- BACK ---------- */}
            <div className="dc" ref={backRef}>
              <img className="dc-bg" src={cardBack} alt="" />
              <div className="dc-contact">
                <span>
                  <FaGlobe /> {COMPANY.website}
                </span>
                <span>
                  <FaEnvelope /> {COMPANY.email}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ================= ASSOCIATE CERTIFICATE ================= */}
        {doc === "certificate" && (
          <div className="dcert" ref={certRef}>
            <img className="dcert-bg" src={certBg} alt="" />
            <img className="dcert-wm" src={logoLeft} alt="" />

            <div className="dcert-title">
              <h2>ANOKHI HOMES PRIVATE LIMITED &amp;</h2>
              <h2>PATLIPUTRA ANOKHI HOMES PRIVATE LIMITED</h2>
            </div>

            <div className="dcert-badge">ASSOCIATE CERTIFICATE</div>

            <div className="dcert-certify">
              <i />
              <span>This is to Certify that</span>
              <i />
            </div>

            <div className="dcert-name" style={{ fontSize: certNameSize }}>
              {name}
            </div>

            <div className="dcert-pill">
              Associate ID : {userData.referralId}
            </div>

            <p className="dcert-text">
              is a registered Associate of Anokhi Homes Private Limited &amp;
              Patliputra Anokhi Homes Private Limited.
            </p>

            <p className="dcert-thanks">
              We appreciate your contribution, commitment and valuable
              association
              <br />
              in the growth of our organization.
            </p>
          </div>
        )}
      </div>

      <p className="ad-hint">
        {doc === "letter"
          ? "Prints on one A4 page."
          : doc === "card"
            ? `Prints at real card size (${CARD_W_MM} × ${CARD_H_MM} mm), front and back on one A4 sheet. Cut along the edges.`
            : "Prints on one landscape A4 page. Choose 'Landscape' if your printer asks."}
      </p>
    </div>
  );
};

export default AgentDocuments;
