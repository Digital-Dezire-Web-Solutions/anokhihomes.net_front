import React, { useEffect, useMemo, useState } from "react";
import Breadcrumb from "../../components/Breadcrumb/Breadcrumb";
import DashboardCard from "../../components/Cards/DashboardCard";
import NiPayments from "../../icons/ni-payments";
import PaymentCard from "../../components/Cards/PaymentCard";
import {
  getAccountDetails,
  getAllColonies,
  getExpense,
  getIncome,
} from "../../Redux/Slices/AppSlices";
import { useDispatch, useSelector } from "react-redux";
import NiSearch from "../../icons/ni-search";
import InvoiceCard from "../../components/Cards/InvoiceCard";
import { formatCurrency } from "../../components/Utils/FormatCurrency";
import formatDate from "../../components/DateFormate/DateFormate";
import "./Expense.css";
import NiOpenEye from "../../icons/ni-openEye";
import ViewModal from "../../components/Modals/ViewModal";
import NiEdit from "../../icons/ni-edit";
import NiDelete from "../../icons/ni-delete";
import Host from "../../Host/Host";
import axios from "axios";
import AddLocationModal from "../../components/Modals/AddLocationModal";
import DeleteModal from "../../components/Modals/DeleteModal";
import NiDots from "../../icons/ni-dots";
import ActionModal from "../../components/Modals/ActionModal";
import { LucidePlus } from "lucide-react";
import { uploadImage } from "../LandingSetting/LandingApi";
import SearchSelect from "../../components/SearchItems/SearchSelect";
import Pagination from "../../components/Pagination/Pagination";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logo from "../../Assets/Logo/logo-anokhi-home-green.png";
import CustomSelect from "../../components/CustomSelect/CustomSelect";
import Loader from "../../components/Loader/Loader";

const DEFAULT_EXPENSE_TYPES = [
  "Associate Advance Loan",
  "Advertisement",
  "Commission",
  "Development",
  "Driver Payment",
  "Electricity",
  "Festival Bonanza Payout",
  "Land Owner",
  "Layout and Booking Form Expense",
  "Meeting",
  "Miscellaneous",
  "Office Canteen",
  "Office Rent",
  "Office Setup Expenses",
  "Patna Office Advance",
  "Patna Office Visit Expense",
  "Personal Vehicle Expense",
  "Stationary Expenses",
  "Tour Expense",
];

const Expense = ({ mood, setAlert }) => {
  const dispatch = useDispatch();
  const { userDetail, expense, allColonies } = useSelector(
    (state) => state.app,
  );
  const [search, setSearch] = useState("");
  const [viewOpen, setViewOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedExpense, setSelectedExpense] = useState(null);

  const [typeFilter, setTypeFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const ITEMS_PER_PAGE = 25;
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeRow, setActiveRow] = useState(false);
  const [selectedDelete, setSelectedDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [customTypes, setCustomTypes] = useState([]);
  const [newType, setNewType] = useState("");
  const [addingType, setAddingType] = useState(false);
  const [selectedColonies, setSelectedColonies] = useState();
  const [manageOpen, setManageOpen] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [formData, setFormData] = useState({
    expenseDate: "",
    type: "",
    project: "",
    name: "",
    amount: "",
    paymentMode: "",
    transactionId: "",
    chequeNumber: "",
    attachment: "",
    remark: "",
  });

  const fetchTypes = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${Host}/api/expense/types`, {
        headers: { "auth-token": token },
      });
      setCustomTypes(res.data); // [{ _id, name }]
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    fetchTypes();
  }, []);
  const EXPENSE_TYPES = useMemo(() => {
    const seen = new Set();
    return [...DEFAULT_EXPENSE_TYPES, ...customTypes.map((t) => t.name)].filter(
      (t) => {
        const k = t.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      },
    );
  }, [customTypes]);


  // const EXPENSE_TYPES = useMemo(() => {
  //   const seen = new Set();
  //   return [...DEFAULT_EXPENSE_TYPES, ...customTypes].filter((t) => {
  //     const k = t.toLowerCase();
  //     if (seen.has(k)) return false;
  //     seen.add(k);
  //     return true;
  //   });
  // }, [customTypes]);

  useEffect(() => {
    dispatch(getAccountDetails());
    dispatch(getExpense());
    dispatch(getAllColonies());
  }, []);

  useEffect(() => {
    if (selectedExpense) {
      setSelectedColonies(selectedExpense.project);

      setFormData({
        expenseDate: selectedExpense.expenseDate?.split("T")[0] || "",
        type: selectedExpense.type || "",
        project: selectedExpense.project?._id || "",
        name: selectedExpense.name || "",
        amount: selectedExpense.amount || "",
        paymentMode: selectedExpense.paymentMode || "",
        transactionId: selectedExpense.transactionId || "",
        chequeNumber: selectedExpense.chequeNumber || "",
        attachment: selectedExpense.attachment || "",
        remark: selectedExpense.remark || "",
      });
    } else {
      setSelectedColonies(null);

      setFormData({
        expenseDate: "",
        type: "",
        project: "",
        name: "",
        amount: "",
        paymentMode: "",
        transactionId: "",
        chequeNumber: "",
        attachment: "",
        remark: "",
      });
    }
  }, [selectedExpense]);

  const filtered = useMemo(() => {
    return expense?.filter((item) => {
      const searchValue = search.toLowerCase();
      const matchSearch =
        item.type?.toLowerCase()?.includes(searchValue) ||
        item.project?.name?.toLowerCase()?.includes(searchValue) ||
        item.project?.locationId?.name?.toLowerCase()?.includes(searchValue) ||
        item.remark?.toLowerCase()?.includes(searchValue) ||
        item.transactionId?.toLowerCase()?.includes(searchValue);
      const matchType = typeFilter === "" || item.type === typeFilter;
      const matchProject =
        projectFilter === "" || item.project?._id === projectFilter;
      const matchFrom =
        !fromDate || new Date(item.expenseDate) >= new Date(fromDate);
      const matchTo = !toDate || new Date(item.expenseDate) <= new Date(toDate);
      return matchSearch && matchType && matchProject && matchFrom && matchTo;
    });
  }, [expense, search, typeFilter, projectFilter, fromDate, toDate]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  const handleFileUpload = (field, file) => {
    if (!file) return;
    const MAX_SIZE = 20 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setAlert({
        message: "Image size should not exceed 20MB",
        status: "Error",
      });
      setTimeout(() => setAlert(null), 3000);
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [field]: file,
    }));
  };

  const handleEdit = (item) => {
    setSelectedExpense(item);
    setIsEditMode(true);
    setOpen(true);
  };

  const handleDelete = (id) => {
    setSelectedDelete(id);
    setDeleteOpen(true);
  };

  const handleAddExpense = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      let attachment = "";
      if (formData.attachment instanceof File) {
        const upload = await uploadImage(formData.attachment);
        attachment = upload.url;
      }
      const payload = {
        ...formData,
        attachment,
      };
      await axios.post(`${Host}/api/expense/add`, payload, {
        headers: {
          "auth-token": token,
        },
      });
      dispatch(getExpense());
      setAlert({
        message: "Expense Added Successfully",
        status: "Success",
      });
      setOpen(false);
      setFormData({
        expenseDate: "",
        type: "",
        project: "",
        name: "",
        amount: "",
        paymentMode: "",
        transactionId: "",
        chequeNumber: "",
        attachment: "",
        remark: "",
      });
      setTimeout(() => setAlert(null), 3000);
    } catch (err) {
      console.log(err);
      setAlert({
        message: "Failed to Add Expense",
        status: "Error",
      });
      setTimeout(() => setAlert(null), 3000);
    }
    setSaving(false);
  };

  const handleUpdate = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      let attachment = formData.attachment;
      if (formData.attachment instanceof File) {
        const upload = await uploadImage(formData.attachment);
        attachment = upload.url;
      }
      const payload = {
        ...formData,
        attachment,
      };

      await axios.put(
        `${Host}/api/expense/edit/${selectedExpense._id}`,
        payload,
        {
          headers: {
            "auth-token": token,
          },
        },
      );

      dispatch(getExpense());
      setAlert({
        message: "Expense Updated Successfully",
        status: "Success",
      });

      setOpen(false);
      setSelectedExpense(null);
      setTimeout(() => setAlert(null), 3000);
    } catch (err) {
      console.log(err);
      setAlert({
        message: "Failed to Update",
        status: "Error",
      });
      setTimeout(() => setAlert(null), 3000);
    }
    setSaving(false);
  };

  const confirmDelete = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      await axios.delete(`${Host}/api/expense/delete/${selectedDelete}`, {
        headers: {
          "auth-token": token,
        },
      });
      dispatch(getExpense());
      setDeleteOpen(false);
      setAlert({
        message: "Expense Deleted Successfully",
        status: "Success",
      });
      setTimeout(() => setAlert(null), 3000);
    } catch (err) {
      console.log(err);
      setAlert({
        message: "Failed to Delete",
        status: "Error",
      });
      setTimeout(() => setAlert(null), 3000);
    }
    setSaving(false);
  };

  const [exportOpen, setExportOpen] = useState(false);

  const EXPORT_COLUMNS = [
    "S.No",
    "Date",
    "Expense Type",
    "Project",
    "Name",
    "Amount",
    "Payment Mode",
    "Transaction ID",
    "Cheque Number",
    "Remark",
    "Created By",
  ];

  const fmt2 = (n) => (Number(n) || 0).toFixed(2);

  const getExportRows = () => {
    return (filtered || []).map((item, index) => ({
      "S.No": index + 1,
      Date: formatDate(item.expenseDate) || "-",
      "Expense Type": item.type || "-",
      Project: item.project?.name || "-",
      Name: item.name || "-",
      Amount: fmt2(item.amount),
      "Payment Mode": item.paymentMode || "-",
      "Transaction ID": item.transactionId || "-",
      "Cheque Number": item.chequeNumber || "-",
      Remark: item.remark || "-",
      "Created By": item.createdBy?.name || "-",
    }));
  };

  /* =====================================================
   EXPORT EXCEL
===================================================== */
  const exportToExcel = () => {
    const rows = getExportRows();

    if (!rows.length) {
      setAlert({ message: "No expense data to export", status: "Error" });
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
    XLSX.utils.book_append_sheet(workbook, worksheet, "Expenses");

    XLSX.writeFile(workbook, "expenses-report.xlsx");

    setAlert({ message: "Excel exported successfully", status: "Success" });
    setTimeout(() => setAlert(null), 3000);
    setExportOpen(false);
  };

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
  /* =====================================================
   EXPORT PDF
===================================================== */
  const exportToPDF = async () => {
    const rows = getExportRows();

    if (!rows.length) {
      setAlert({ message: "No expense data to export", status: "Error" });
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
    doc.text("Expenses Report", 14, 15);

    doc.setFontSize(9);
    doc.text(`Total Records: ${rows.length}`, 14, 22);

    const columns = Object.keys(rows[0]);
    const body = rows.map((row) => columns.map((column) => row[column] ?? "-"));

    const baseWidths = {
      "S.No": 8,
      Date: 16,
      "Expense Type": 26,
      Project: 22,
      Name: 20,
      Amount: 16,
      "Payment Mode": 18,
      "Transaction ID": 24,
      "Cheque Number": 20,
      Remark: 26,
      "Created By": 18,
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
        fontSize: 7,
        cellPadding: 1.3,
        overflow: "linebreak",
        valign: "middle",
        halign: "left",
        lineWidth: 0.1,
      },
      headStyles: { fontSize: 7.5, fontStyle: "bold", valign: "middle" },
      bodyStyles: { valign: "middle" },
      columnStyles,
      margin,
      didDrawPage: drawLogo,
    });

    doc.save("expenses-report.pdf");

    setAlert({ message: "PDF exported successfully", status: "Success" });
    setTimeout(() => setAlert(null), 3000);
    setExportOpen(false);
  };

  const handleAddType = async () => {
    const name = newType.trim();
    if (!name) return;

    try {
      setAddingType(true);
      const token = localStorage.getItem("token");
      await axios.post(
        `${Host}/api/expense/types`,
        { name },
        { headers: { "auth-token": token } },
      );
      await fetchTypes();
      setFormData((prev) => ({ ...prev, type: name })); // select it right away
      setNewType("");
      setAlert({ message: "Expense type added", status: "Success" });
    } catch (err) {
      setAlert({
        message: err.response?.data?.message || "Failed to add type",
        status: "Error",
      });
    } finally {
      setAddingType(false);
      setTimeout(() => setAlert(null), 3000);
    }
  };

  const flash = (message, status) => {
    setAlert({ message, status });
    setTimeout(() => setAlert(null), 3000);
  };

  const handleUpdateType = async (t) => {
    const name = editingName.trim();
    if (!name || name === t.name) {
      setEditingTypeId(null);
      return;
    }
    try {
      const token = localStorage.getItem("token");
      await axios.put(
        `${Host}/api/expense/types/${t._id}`,
        { name },
        { headers: { "auth-token": token } },
      );
      await fetchTypes();
      dispatch(getExpense()); // old expenses now carry the new name
      if (typeFilter === t.name) setTypeFilter(name);
      setEditingTypeId(null);
      flash("Expense type updated", "Success");
    } catch (err) {
      flash(err.response?.data?.message || "Failed to update type", "Error");
    }
  };

  const handleDeleteType = async (t) => {
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${Host}/api/expense/types/${t._id}`, {
        headers: { "auth-token": token },
      });
      await fetchTypes();
      if (typeFilter === t.name) setTypeFilter("");
      setConfirmDeleteId(null);
      flash("Expense type deleted", "Success");
    } catch (err) {
      setConfirmDeleteId(null);
      flash(err.response?.data?.message || "Failed to delete type", "Error");
    }
  };

  return (
    <div className="plot-container">
      <div className="table-filters">
        <div className="page-head-title">
          <h2>Expense</h2>
          <Breadcrumb />
        </div>
        <div className="page-tools">
          <button
            className="add-button"
            onClick={() => {
              setSelectedExpense(null);
              setSelectedColonies(null);
              setIsEditMode(false);

              setFormData({
                expenseDate: "",
                type: "",
                project: "",
                name: "",
                amount: "",
                paymentMode: "",
                transactionId: "",
                chequeNumber: "",
                attachment: "",
                remark: "",
              });

              setOpen(true);
            }}
          >
            <LucidePlus /> Add
          </button>
          <div className="searchItem">
            <NiSearch />

            <input
              placeholder="Search Project.... "
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <button className="add-button" onClick={() => setExportOpen(true)}>
            <Download size={18} />
            Export
          </button>
          {mood === "admin" && (
            <button className="add-button" onClick={() => setManageOpen(true)}>
              Types
            </button>
          )}
        </div>
      </div>
      <div className="dashboard-container">
        <div className="dashboard-wrapper">
          <div className="filter-grid page-tools table-filters">
            {/* <div className="searchItem">
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Types</option>

                {EXPENSE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div> */}
            <CustomSelect
              className="cs-filter"
              value={typeFilter}
              onChange={(v) => {
                setTypeFilter(v);
                setPage(1);
              }}
              placeholder="All Types"
              options={[
                { value: "", label: "All Types" },
                ...EXPENSE_TYPES.map((type) => ({
                  value: type,
                  label: type,
                })),
              ]}
            />
            <div className="searchItem">
              <label>From</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>

            <div className="searchItem">
              <label>To</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            <CustomSelect
              className="cs-filter"
              value={projectFilter}
              onChange={(v) => {
                setProjectFilter(v);
                setPage(1);
              }}
              placeholder="All Projects"
              options={[
                { value: "", label: "All Projects" },
                ...allColonies?.map((project) => ({
                  value: project._id,
                  label: project.name,
                })),
              ]}
            />
          </div>
          <div className="card table-box">
            <div className="table expense-table">
              <div className="table-head">
                <span>S.No</span>
                <span>Date</span>
                <span>Expense Type</span>
                <span>Project</span>
                <span>Name</span>
                <span>Amount</span>
                <span>Payment</span>
                <span>Action</span>
              </div>

              {paginated?.length === 0 ? (
                <Loader />
              ) : (
                paginated?.map((item, index) => (
                  <div className="table-row" key={item._id}>
                    <span>{index + 1}</span>
                    <span>{formatDate(item.expenseDate)}</span>
                    <span>{item.type}</span>
                    <span>{item.project?.name || "-"}</span>
                    <span>{item.name || "-"}</span>
                    <span>₹{formatCurrency(item.amount)}</span>
                    <span>{item.paymentMode}</span>

                    <div className=" dots">
                      <span
                        onClick={() => {
                          setSelectedExpense(item);
                          setViewOpen(true);
                        }}
                      >
                        <NiOpenEye />
                      </span>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(item);
                        }}
                      >
                        <NiEdit />
                      </span>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(item._id);
                        }}
                      >
                        <NiDelete />
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          <Pagination page={page} totalPages={totalPages} setPage={setPage} />
        </div>
        <ViewModal
          open={viewOpen}
          onClose={() => {
            setViewOpen(false);
            setSelectedExpense(null);
          }}
          title="Expense Details"
        >
          {selectedExpense && (
            <div className="payment-details">
              <p>
                <strong>Date :</strong>{" "}
                {formatDate(selectedExpense.expenseDate)}
              </p>
              <p>
                <strong>Name :</strong> {selectedExpense?.name}
              </p>

              <p>
                <strong>Expense Type :</strong> {selectedExpense.type}
              </p>

              <p>
                <strong>Project :</strong>{" "}
                {selectedExpense.project?.name || "-"}
              </p>

              <p>
                <strong>Amount :</strong> ₹
                {formatCurrency(selectedExpense.amount)}
              </p>

              <p>
                <strong>Payment Mode :</strong> {selectedExpense.paymentMode}
              </p>

              {selectedExpense.transactionId && (
                <p>
                  <strong>Transaction ID :</strong>{" "}
                  {selectedExpense.transactionId}
                </p>
              )}

              {selectedExpense.chequeNumber && (
                <p>
                  <strong>Cheque Number :</strong>{" "}
                  {selectedExpense.chequeNumber}
                </p>
              )}

              {selectedExpense.attachment && (
                <>
                  <strong>Attachment</strong>

                  <br />

                  <img
                    src={selectedExpense.attachment}
                    alt=""
                    style={{
                      width: 220,
                      borderRadius: 10,
                      marginTop: 10,
                    }}
                  />
                </>
              )}

              <p>
                <strong>Remark :</strong> {selectedExpense.remark || "-"}
              </p>

              <p>
                <strong>Created By :</strong> {selectedExpense.createdBy?.name}
              </p>
            </div>
          )}
        </ViewModal>
        <AddLocationModal
          open={open}
          onClose={() => {
            setOpen(false);
            setSelectedExpense(null);
            setIsEditMode(false);
          }}
          title={isEditMode ? "Edit Expense" : "Add Expense"}
        >
          <div className="field">
            <label>Date</label>

            <input
              type="date"
              value={formData.expenseDate}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  expenseDate: e.target.value,
                })
              }
            />
          </div>
          <div className="field">
            <SearchSelect
              label="Project"
              placeholder="Select Project"
              options={allColonies}
              value={selectedColonies}
              onChange={(selected) => {
                setSelectedColonies(selected);

                setFormData({
                  ...formData,
                  project: selected._id,
                });
              }}
              displayKey="name"
              searchKeys={["name"]}
              renderOption={(p) => (
                <div>
                  <b>{p.name}</b>
                  <small style={{ display: "block", color: "#666" }}>
                    {p.locationId?.name}
                  </small>
                </div>
              )}
            />
          </div>

          <div className="field">
            <label>Expense Type</label>

            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  type: e.target.value,
                })
              }
            >
              <option value="">Select Expense Type</option>

              {EXPENSE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {mood === "admin" && (
              <div
                style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}
              >
                <input
                  placeholder="Add new expense type..."
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddType();
                    }
                  }}
                />
                <div className="modal-actions">
                  <button
                    type="button"
                    // className="add-button"
                    disabled={addingType || !newType.trim()}
                    onClick={handleAddType}
                  >
                    {addingType ? "Adding..." : "Add"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="field">
            <label>Name</label>

            <input
              value={formData.name}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  name: e.target.value,
                })
              }
            />
          </div>
          <div className="field">
            <label>Amount</label>

            <input
              value={formData.amount}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  amount: e.target.value,
                })
              }
            />
          </div>

          <div className="field">
            <label>Payment Mode</label>

            <select
              value={formData.paymentMode}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  paymentMode: e.target.value,
                })
              }
            >
              <option value="">Select</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>

          {["UPI", "Bank Transfer"].includes(formData.paymentMode) && (
            <div className="field">
              <label>Transaction ID</label>

              <input
                value={formData.transactionId}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    transactionId: e.target.value,
                  })
                }
              />
            </div>
          )}

          {formData.paymentMode === "Cheque" && (
            <div className="field">
              <label>Cheque Number</label>

              <input
                value={formData.chequeNumber}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    chequeNumber: e.target.value,
                  })
                }
              />
            </div>
          )}

          <div className="field">
            <label>Attachment</label>

            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                handleFileUpload("attachment", e.target.files[0])
              }
            />

            {formData.attachment && (
              <img
                src={
                  formData.attachment instanceof File
                    ? URL.createObjectURL(formData.attachment)
                    : formData.attachment
                }
                alt=""
                style={{
                  width: 120,
                  marginTop: 10,
                  borderRadius: 8,
                }}
              />
            )}
          </div>

          <div className="field">
            <label>Remark</label>

            <textarea
              value={formData.remark}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  remark: e.target.value,
                })
              }
            />
          </div>

          <div className="modal-actions">
            <button
              disabled={saving}
              onClick={isEditMode ? handleUpdate : handleAddExpense}
            >
              {saving
                ? "Saving..."
                : isEditMode
                  ? "Update Expense"
                  : "Add Expense"}
            </button>
          </div>
        </AddLocationModal>
        <DeleteModal open={deleteOpen} onClose={() => setDeleteOpen(false)}>
          <p>Are you sure you want to delete this expense?</p>

          <div className="modal-actions">
            <button disabled={saving} onClick={confirmDelete}>
              {saving ? "Deleting..." : "Yes, Delete"}
            </button>

            <button
              className="btn-outline"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </button>
          </div>
        </DeleteModal>
        <AddLocationModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          title="Export Expenses Report"
        >
          <div className="export-modal-body">
            <p style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
              This will export whatever is currently shown by the search, type,
              project and date filters ({filtered?.length || 0} record
              {filtered?.length === 1 ? "" : "s"}).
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
        <AddLocationModal
  open={manageOpen}
  onClose={() => {
    setManageOpen(false);
    setEditingTypeId(null);
    setConfirmDeleteId(null);
  }}
  title="Manage Expense Types"
>
  {customTypes.length === 0 ? (
    <p style={{ fontSize: "0.85rem" }}>
      No custom types yet. Add one from the expense form.
    </p>
  ) : (
    <div className="installment-box">
      {customTypes.map((t) => (
        <div
          className="installment"
          key={t._id}
          style={{ alignItems: "center", gap: "0.5rem" }}
        >
          {editingTypeId === t._id ? (
            <>
              <input
                value={editingName}
                autoFocus
                onChange={(e) => setEditingName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleUpdateType(t);
                  if (e.key === "Escape") setEditingTypeId(null);
                }}
              />
              <span style={{ display: "flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  className="add-button"
                  onClick={() => handleUpdateType(t)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setEditingTypeId(null)}
                >
                  Cancel
                </button>
              </span>
            </>
          ) : confirmDeleteId === t._id ? (
            <>
              <span>Delete "{t.name}"?</span>
              <span style={{ display: "flex", gap: "0.4rem" }}>
                <button type="button" onClick={() => handleDeleteType(t)}>
                  Yes
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setConfirmDeleteId(null)}
                >
                  No
                </button>
              </span>
            </>
          ) : (
            <>
              <span>{t.name}</span>
              <span className="dots">
                <span
                  onClick={() => {
                    setEditingTypeId(t._id);
                    setEditingName(t.name);
                  }}
                >
                  <NiEdit />
                </span>
                <span onClick={() => setConfirmDeleteId(t._id)}>
                  <NiDelete />
                </span>
              </span>
            </>
          )}
        </div>
      ))}
    </div>
  )}
</AddLocationModal>
      </div>
    </div>
  );
};

export default Expense;
