import React, { useEffect, useMemo, useState } from "react";
import "./Booking.css";
import Breadcrumb from "../../components/Breadcrumb/Breadcrumb";
import { useNavigate } from "react-router-dom";
import { LucidePlus } from "lucide-react";
import AddLocationModal from "../../components/Modals/AddLocationModal";
import NiSearch from "../../icons/ni-search";
import BookingCard from "../../components/Cards/BookingCard";
import BookingData from "../../components/Data/BookingData";
// import SearchSelect from "../../components/SearchItems/SearchSelect";
import CancellationPolicy from "../../components/Policies/CancellationPolicy";
import { useDispatch, useSelector } from "react-redux";
import {
  getAccountDetails,
  getBooking,
  getPaymentTerms,
  getPlots,
  getSiteVisit,
  getUser,
} from "../../Redux/Slices/AppSlices";
import axios from "axios";
import Host from "../../Host/Host";
import { formatCurrency } from "../../components/Utils/FormatCurrency";
import AddBookingForm from "../../components/UserForm/AddBookingForm";
import Pagination from "../../components/Pagination/Pagination";
import {
  Download,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Table2,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import formatDate from "../../components/DateFormate/DateFormate";
import logo from "../../Assets/Logo/logo-anokhi-home-green.png";
import CustomSelect from "../../components/CustomSelect/CustomSelect";
import Loader from "../../components/Loader/Loader";
import { saveWorkbook } from "../../components/Utils/saveFile";
import NiList from "../../icons/ni-list";
import NiCard from "../../icons/ni-card";
import NiOpenEye from "../../icons/ni-openEye";

const ITEMS_PER_PAGE = 15;
const STATUS_OPTIONS = ["all", "confirmed", "pending", "approval", "rejected"];
const TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "booking", label: "Booking (0-29)%" },
  { value: "registry", label: "Registry (30-100)%" },
  { value: "canceled", label: "Canceled" },
];

const getBookingType = (b) => {
  const s = b?.status?.toLowerCase();
  if (["rejected", "cancelled", "canceled"].includes(s)) return "canceled";

  const paid = Number(b?.amountPaid || 0);
  const bookingAmt = Number(b?.paymentSchedule?.booking?.amount || 0);
  const agreementAmt = Number(b?.paymentSchedule?.agreement?.amount || 0);

  if (
    s === "completed" ||
    (bookingAmt > 0 && paid >= bookingAmt + agreementAmt)
  )
    return "registry";

  return "booking";
};

const typeLabel = (v) =>
  TYPE_OPTIONS.find((o) => o.value === v)?.label || "All Types";

const Booking = ({ mood, setAlert, landingPage }) => {
  const dispatch = useDispatch();
  const { userDetail, booking, users, siteVisit, plots, paymentTerms } =
    useSelector((state) => state.app);
  const [customersList, setCustomersList] = useState([]);
  const [agentsList, setAgentsList] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dispatch(getAccountDetails());
    Promise.resolve(dispatch(getBooking())).finally(() => setLoading(false));
    dispatch(getUser());
    dispatch(getSiteVisit());
    dispatch(getPaymentTerms());
  }, []);

  useEffect(() => {
    if (users?.length) {
      const customers = users.filter((user) => user.role === "user");
      const agents = users.filter((user) => user.role === "agent");
      setCustomersList(customers);
      setAgentsList(agents);
    }
  }, [users]);

  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [search, setSearch] = useState();
  const [policyOpen, setPolicyOpen] = useState(false);
  const [colonyFilter, setColonyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [viewMode, setViewMode] = useState("card"); // "card" | "table"
  const [viewId, setViewId] = useState(null);
  const viewItem = booking?.find((b) => b._id === viewId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [formData, setFormData] = useState({
    id: "",
    customer: "",
    plot: "",
    amount: "",
    // amountPaid: "",
    status: "",
    amountRequested: "",
  });

  useEffect(() => {
    if (selectedBooking) {
      setFormData(selectedBooking);
    } else {
      setFormData({
        id: "",
        customer: "",
        plot: "",
        amount: "",
        // amountPaid: "",
        status: "",
        amountRequested: "",
      });
    }
  }, [selectedBooking]);

  useEffect(() => {
    if (formData?.colony) {
      dispatch(getPlots(formData?.colony?._id));
    }
  }, [formData?.colony?._id]);

  // console.log(booking, "booking")
  const [filter, setFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  // console.log(filter, "filter");

  // Lower number = shown earlier. Anything not listed (rejected, etc.) goes last.
  const STATUS_ORDER = {
    approval: 0,
    pending: 1,
    confirmed: 2,
    completed: 2,
  };

  const filteredData = useMemo(() => {
    const base = (booking || []).filter((d) => {
      const matchStatus = filter === "all" || d?.status === filter;
      const matchSearch =
        !search ||
        d?.customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
        d?.customer?.phone?.includes(search);
      const matchColony = !colonyFilter || d?.colony?._id === colonyFilter;

      const created = new Date(d?.createdAt);
      const matchFrom =
        !fromDate || created >= new Date(`${fromDate}T00:00:00`);
      const matchTo = !toDate || created <= new Date(`${toDate}T23:59:59.999`);

      const matchType = !typeFilter || getBookingType(d) === typeFilter;
      return (
        matchStatus &&
        matchSearch &&
        matchColony &&
        matchFrom &&
        matchTo &&
        matchType
      );
    });

    return base.sort((a, b) => {
      const aRank = STATUS_ORDER[a?.status?.toLowerCase()] ?? 99;
      const bRank = STATUS_ORDER[b?.status?.toLowerCase()] ?? 99;
      if (aRank !== bRank) return aRank - bRank;
      return new Date(b?.createdAt) - new Date(a?.createdAt);
    });
  }, [booking, filter, search, colonyFilter, fromDate, toDate, typeFilter]);

  // reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, search, colonyFilter, fromDate, toDate, typeFilter]);

  const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentData = filteredData.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE,
  );

  // unique projects (colonies) found in the loaded bookings
  const colonyOptions = useMemo(() => {
    const map = new Map();
    (booking || []).forEach((b) => {
      if (b?.colony?._id && !map.has(b.colony._id)) {
        map.set(b.colony._id, b.colony.name);
      }
    });
    return [...map]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [booking]);
  // const handleAddBooking = () => {
  //   const newBooking = {
  //     ...formData,
  //     status: mood === "admin" ? "Confirmed" : "Pending",
  //   };
  //   console.log("Adding booking:", newBooking);
  //   setOpen(false);
  //   setAlert({
  //     message: `Plot ${newBooking.plot} has been booked successfully!`,
  //     status: "Success",
  //   });
  //   setTimeout(() => {
  //     setAlert(null);
  //   }, 5000);
  // };
  // const handleAddBooking = async () => {
  //   setSaving(true);
  //   try {
  //     const token = localStorage.getItem("token");

  //     if (!selectedPlot) {
  //       setAlert({ message: "Please select plot", status: "Error" });
  //       setTimeout(() => setAlert(null), 3000);
  //       return;
  //     }

  //     if (!formData.requestAmount) {
  //       setAlert({ message: "Enter request amount", status: "Error" });
  //       setTimeout(() => setAlert(null), 3000);
  //       return;
  //     }

  //     if (!formData.termsAccepted) {
  //       setAlert({
  //         message: "Please accept terms & conditions",
  //         status: "Error",
  //       });
  //       setTimeout(() => setAlert(null), 3000);
  //       return;
  //     }

  //     console.log(formData, "formData");
  //     const res = await axios.post(
  //       `${Host}/api/booking/add`,
  //       {
  //         sitevisitId: formData.sitevisitId, // 🔥 IMPORTANT
  //         customer: formData.customer._id,
  //         location: formData.location?._id,
  //         colony: formData.colony?._id,
  //         plot: selectedPlot._id, // 🔥 IMPORTANT

  //         requestAmount: formData.requestAmount,

  //         bookingDays: formData.bookingDays,
  //         agreementDays: formData.agreementDays,
  //         fullPaymentDays: formData.fullPaymentDays,

  //         termsAccepted: formData.termsAccepted,
  //       },
  //       {
  //         headers: {
  //           "auth-token": token,
  //           "Content-Type": "application/json",
  //         },
  //       },
  //     );

  //     setAlert({
  //       message: "Booking created successfully",
  //       status: "Success",
  //     });

  //     dispatch(getBooking());
  //     setOpen(false);
  //     setTimeout(() => setAlert(null), 3000);
  //     setSaving(false);
  //   } catch (err) {
  //     console.error(err);
  //     setAlert({
  //       message: err.response?.data?.message || "Booking failed",
  //       status: "Error",
  //     });
  //     setTimeout(() => setAlert(null), 3000);
  //     setSaving(false);
  //   }
  // };

  const handleEditBooking = () => {
    setSaving(true);
    console.log("Editing booking:", formData);
    setOpen(false);
    setAlert({ message: "Booking updated successfully!", status: "Success" });
    setTimeout(() => {
      setAlert(null);
    }, 5000);
    setSaving(false);
  };

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedProjects, setSelectedProjects] = useState(null);
  const [selectedPlot, setSelectedPlot] = useState(null);
  const totalAmount = Number(selectedPlot?.price || 0);
  const paidAmount = Number(formData.amountPaid || 0);
  const siteVisitOptions = siteVisit.map((item) => ({
    ...item,
    name: item.customer?.name,
  }));

  const [exportOpen, setExportOpen] = useState(false);

  const EXPORT_COLUMNS = [
    "S.No",
    "Date",
    "Customer",
    "Phone",
    "Associate",
    "Location",
    "Colony",
    "Plot",
    "Total Amount",
    "Amount Paid",
    "Type",
    "Status",
  ];

  const fmt2 = (n) => (Number(n) || 0).toFixed(2);

  const capitalize = (str) => {
    if (!str) return "-";
    return str
      .toString()
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const getExportRows = () => {
    return (filteredData || []).map((item, index) => ({
      "S.No": index + 1,
      Date: formatDate(item?.createdAt) || "-",
      Customer: item?.customer?.name || "-",
      Phone: item?.customer?.phone || "-",
      Associate: item?.agent?.name || "-",
      Location: item?.location?.name || "-",
      Colony: item?.colony?.name || "-",
      Plot: item?.plot?.plotNumber || "-",
      "Total Amount": fmt2(item?.finalAmount),
      "Amount Paid": fmt2(item?.amountPaid),
      Type: typeLabel(getBookingType(item)),
      Status: capitalize(item?.status),
    }));
  };

  /* =====================================================
   EXPORT EXCEL
===================================================== */
  const exportToExcel = async () => {
    const rows = getExportRows();

    if (!rows.length) {
      setAlert({ message: "No booking data to export", status: "Error" });
      setTimeout(() => setAlert(null), 3000);
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(rows);

    const columnWidths = Object.keys(rows[0]).map((key) => {
      const maxLength = Math.max(
        key.length,
        ...rows.map((row) => String(row[key] ?? "").length),
      );
      return { wch: Math.min(maxLength + 3, 40) };
    });

    worksheet["!cols"] = columnWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bookings");

    XLSX.utils.book_append_sheet(workbook, worksheet, "Bookings");
    await saveWorkbook(workbook, `Bookings-${typeFilter || "all"}`);

    setAlert({ message: "Excel exported successfully", status: "Success" });
    setTimeout(() => setAlert(null), 3000);
    setExportOpen(false);
  };
  /* =====================================================
   EXPORT PDF
===================================================== */
  const loadLogo = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img, 0, 0);
        resolve({
          data: canvas.toDataURL("image/png"),
          ratio: img.naturalWidth / img.naturalHeight,
        });
      };
      img.onerror = () => resolve(null); // export still works without the logo
      img.src = src;
    });
  const exportToPDF = async () => {
    const rows = getExportRows();

    if (!rows.length) {
      setAlert({ message: "No booking data to export", status: "Error" });
      setTimeout(() => setAlert(null), 3000);
      return;
    }

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const logoImg = await loadLogo(logo);
    const LOGO_HEIGHT = 14; // mm
    const RIGHT_MARGIN = 5; // matches this table's right margin

    const drawLogo = () => {
      if (!logoImg) return;
      const w = LOGO_HEIGHT * logoImg.ratio; // keeps the aspect ratio
      const x = doc.internal.pageSize.getWidth() - RIGHT_MARGIN - w;
      doc.addImage(logoImg.data, "PNG", x, 6, w, LOGO_HEIGHT);
    };

    doc.setFontSize(18);
    doc.text(
      typeFilter
        ? `Bookings Report - ${typeLabel(typeFilter)}`
        : "Bookings Report",
      14,
      15,
    );

    doc.setFontSize(9);
    doc.text(`Total Records: ${rows.length}`, 14, 22);

    const columns = Object.keys(rows[0]);
    const body = rows.map((row) => columns.map((column) => row[column] ?? "-"));

    const baseWidths = {
      "S.No": 8,
      Date: 18,
      Customer: 24,
      Phone: 18,
      Associate: 22,
      Location: 20,
      Colony: 22,
      Plot: 14,
      "Total Amount": 20,
      "Amount Paid": 20,
      Type: 14,
      Status: 16,
    };

    const margin = { top: 27, left: 8, right: 8, bottom: 10 };
    const pageWidth = doc.internal.pageSize.getWidth();
    const availableWidth = pageWidth - margin.left - margin.right;

    const totalBase = columns.reduce(
      (sum, col) => sum + (baseWidths[col] || 18),
      0,
    );
    const scale = availableWidth / totalBase;

    const columnStyles = {};
    columns.forEach((column, index) => {
      const base = baseWidths[column] || 18;
      columnStyles[index] = { cellWidth: base * scale };
    });

    autoTable(doc, {
      head: [columns],
      body,
      startY: margin.top,
      theme: "grid",
      tableWidth: "auto",
      styles: {
        fontSize: 7.5,
        cellPadding: 1.4,
        overflow: "linebreak",
        valign: "middle",
        halign: "left",
        lineWidth: 0.1,
      },
      headStyles: { fontSize: 8, fontStyle: "bold", valign: "middle" },
      bodyStyles: { valign: "middle" },
      columnStyles,
      margin,
      didDrawPage: drawLogo,
    });

    doc.save(`bookings-${typeFilter || "all"}-report.pdf`);

    setAlert({ message: "PDF exported successfully", status: "Success" });
    setTimeout(() => setAlert(null), 3000);
    setExportOpen(false);
  };

  // console.log(siteVisit, "siteVisit")
  // console.log(selectedCustomer, "selectedCustomer")
  // console.log(selectedPlot, "selectedPlot")
  return (
    <div className="plot-container">
      {/* Filters */}
      <div className="table-filters">
        <div className="page-head-title">
          <h2>Bookings</h2>
          <Breadcrumb />
        </div>
        <div className="page-tools">
          {(mood === "admin" || mood === "staff") && (
            <button
              className="add-button"
              onClick={() => {
                setSelectedBooking(null);
                setIsEditMode(false);
                setOpen(true);
              }}
            >
              <LucidePlus /> Add
            </button>
          )}
          <div className="searchItem">
            <NiSearch />
            <input
              placeholder="Search Name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
            />
          </div>
          <CustomSelect
            className="cs-filter"
            value={typeFilter}
            onChange={(v) => setTypeFilter(v)}
            placeholder="All Types"
            options={TYPE_OPTIONS}
          />
          <div className="page-toggle">
            <span
              className={`${viewMode === "card" ? "active" : ""}`}
              onClick={() => setViewMode("card")}
            >
              <NiList />
            </span>
            <span
              className={`${viewMode === "table" ? "active" : ""}`}
              onClick={() => setViewMode("table")}
            >
              <NiCard />
            </span>
          </div>
          <button className="add-button" onClick={() => setExportOpen(true)}>
            <Download size={18} />
            Export
          </button>
        </div>
      </div>
      <div className="page-tools" style={{ marginBottom: "0.5rem" }}>
        <CustomSelect
          className="cs-filter"
          value={filter}
          onChange={(v) => setFilter(v)}
          placeholder="All Status"
          options={STATUS_OPTIONS.map((s) => ({
            value: s,
            label:
              s === "all"
                ? "All Status"
                : s.charAt(0).toUpperCase() + s.slice(1),
          }))}
        />

        <CustomSelect
          className="cs-filter"
          value={colonyFilter}
          onChange={(v) => setColonyFilter(v)}
          placeholder="All Projects"
          options={[{ value: "", label: "All Projects" }, ...colonyOptions]}
        />

        <div className="searchItem">
          <label>From</label>
          <input
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </div>

        <div className="searchItem">
          <label>To</label>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : currentData.length === 0 ? (
        <div className="no-data card">No bookings found</div>
      ) : viewMode === "card" ? (
        <div className="user-card-box">
          {currentData.map((item) => (
            <BookingCard
              key={item._id}
              item={item}
              setSelectedBooking={setSelectedBooking}
              setIsEditMode={setIsEditMode}
              setOpen={setOpen}
              mood={mood}
              setAlert={setAlert}
            />
          ))}
        </div>
      ) : (
        <div className="booking-table-wrap card">
          <table className="booking-table ">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Phone</th>
                {mood !== "agent" && <th>Associate</th>}
                <th>Plot</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Remaining</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {currentData.map((item, i) => {
                const total = Number(item?.finalAmount || 0);
                const paid = Number(item?.amountPaid || 0);
                return (
                  <tr key={item._id}>
                    <td>{startIndex + i + 1}</td>
                    <td>{formatDate(item?.createdAt)}</td>
                    <td style={{ textTransform: "capitalize" }}>
                      {item?.customer?.name || "-"}
                    </td>
                    <td>{item?.customer?.phone || "-"}</td>
                    {mood !== "agent" && <td>{item?.agent?.name || "-"}</td>}
                    <td>
                      {item?.plot?.plotNumber}, {item?.colony?.name},{" "}
                      {item?.location?.name}
                    </td>
                    <td>₹{formatCurrency(total)}</td>
                    <td>₹{formatCurrency(paid)}</td>
                    <td>₹{formatCurrency(total - paid)}</td>
                    <td>{typeLabel(getBookingType(item))}</td>
                    <td>
                      <span
                        className={`status ${
                          item.status === "confirmed"
                            ? "active"
                            : item.status === "pending"
                              ? "pending"
                              : item.status === "approval"
                                ? "pending2"
                                : item.status === "rejected"
                                  ? "failed"
                                  : ""
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="dots">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewId(item._id);
                          }}
                        >
                          <NiOpenEye />
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {viewMode === "table" && viewItem && (
        <BookingCard
          key={viewItem._id}
          item={viewItem}
          modalOnly
          onViewClose={() => setViewId(null)}
          mood={mood}
          setAlert={setAlert}
        />
      )}
      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          setPage={setCurrentPage}
        />
      )}
      <AddLocationModal
        open={open}
        onClose={() => setOpen(false)}
        title={isEditMode ? "Edit Booking" : "Add Booking"}
      >
        <AddBookingForm
          setAlert={setAlert}
          isEditMode={isEditMode}
          handleEditBooking={handleEditBooking}
          setOpen={setOpen}
          setPolicyOpen={setPolicyOpen}
        />
      </AddLocationModal>
      <AddLocationModal
        open={policyOpen}
        onClose={() => setPolicyOpen(false)}
        title="Cancellation Policy"
      >
        <CancellationPolicy landingPage={landingPage} />
      </AddLocationModal>
      <AddLocationModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Bookings Report"
      >
        <div className="export-modal-body">
          <p style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
            This will export whatever is currently shown by the search and
            status filters ({filteredData?.length || 0} record
            {filteredData?.length === 1 ? "" : "s"}).
          </p>

          <div className="export-fields">
            <p>Export includes:</p>
            {EXPORT_COLUMNS.map((col) => (
              <span key={col}>{col}</span>
            ))}
          </div>
        </div>

        <div className="modal-actions" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="export-excel-btn"
            onClick={exportToExcel}
          >
            <FileSpreadsheet size={18} />
            Excel
          </button>

          <button
            type="button"
            className="export-pdf-btn"
            onClick={exportToPDF}
          >
            <FileText size={18} />
            PDF
          </button>
        </div>
      </AddLocationModal>
    </div>
  );
};

export default Booking;
