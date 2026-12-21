import React, { useEffect, useMemo, useState } from "react";
import "../Booking/Booking.css";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ShieldAlert } from "lucide-react";
import Breadcrumb from "../../components/Breadcrumb/Breadcrumb";
import NiSearch from "../../icons/ni-search";
import Loader from "../../components/Loader/Loader";
import Pagination from "../../components/Pagination/Pagination";
import formatDate from "../../components/DateFormate/DateFormate";
import { formatCurrency } from "../../components/Utils/FormatCurrency";
import { getBooking } from "../../Redux/Slices/AppSlices";
import NiOpenEye from "../../icons/ni-openEye";
import BookingCard from "../../components/Cards/BookingCard";

const ITEMS_PER_PAGE = 25;

const Customers = ({ mood, setAlert }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { booking } = useSelector((state) => state.app);
  const canView = mood === "admin" || mood === "staff";

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [viewId, setViewId] = useState(null);
  const viewItem = booking?.find((b) => b._id === viewId);

  useEffect(() => {
    if (!canView) return;
    Promise.resolve(dispatch(getBooking())).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // one row per booking, newest first
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (booking || [])
      .filter((b) => {
        if (!q) return true;
        return (
          b?.customer?.name?.toLowerCase().includes(q) ||
          b?.customer?.phone?.toString().includes(q) ||
          b?.customer?.referralId?.toLowerCase().includes(q) ||
          b?.agent?.name?.toLowerCase().includes(q) ||
          b?.agent?.referralId?.toLowerCase().includes(q) ||
          b?.colony?.name?.toLowerCase().includes(q) ||
          b?.plot?.plotNumber?.toString().toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b?.createdAt) - new Date(a?.createdAt));
  }, [booking, search]);

  const totalPages = Math.ceil(rows.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentData = rows.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  console.log(currentData, "currentData");
  if (!mood) {
    return (
      <div className="plot-container">
        <Loader />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="plot-container">
        <div className="table-filters">
          <div className="page-head-title">
            <h2>Customers</h2>
            <Breadcrumb />
          </div>
        </div>
        <div className="card not-allowed-box">
          <ShieldAlert size={42} />
          <h3>Not Allowed</h3>
          <p>You do not have permission to view this page.</p>
          <div className="modal-actions">
            <button onClick={() => navigate("/dashboard")}>
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="plot-container">
      <div className="table-filters">
        <div className="page-head-title">
          <h2>Customers</h2>
          <Breadcrumb />
        </div>
        <div className="page-tools">
          <div className="searchItem">
            <NiSearch />
            <input
              placeholder="Search Name, Mobile, Plot..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : currentData.length === 0 ? (
        <div className="no-data card">No customers found</div>
      ) : (
        <div className="booking-table-wrap card">
          <table className="booking-table">
            <thead>
              <tr>
                <th>Sr. No.</th>
                <th>Customer Code</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Referral ID</th>
                <th>Referral Name</th>
                <th>Rank</th>
                <th>Project</th>
                <th>Plot No.</th>
                <th>Area</th>
                <th>Rate</th>
                <th>Price</th>
                <th>Booking Date</th>
                <th>Entry By</th>
                {/* <th>Edit By</th> */}
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {currentData.map((b, i) => (
                <tr key={b._id}>
                  <td>{startIndex + i + 1}</td>
                  <td>{b?.customer?.referralId || "-"}</td>
                  <td style={{ textTransform: "uppercase" }}>
                    {b?.customer?.name || "-"}
                  </td>
                  <td>{b?.customer?.phone || "-"}</td>
                  <td>{b?.agent?.referralId || "-"}</td>
                  <td>{b?.agent?.name || "-"}</td>
                  <td>{b?.agent?.designation || "-"}</td>
                  <td>
                    {b?.colony?.name || "-"}
                    {b?.location?.name ? `, ${b.location.name}` : ""}
                  </td>
                  <td>{b?.plot?.plotNumber || "-"}</td>
                  <td>{b?.plotArea || "-"}</td>
                  <td>
                    {b?.requestAmount ? formatCurrency(b.requestAmount) : "-"}
                  </td>
                  <td>₹{formatCurrency(b?.finalAmount)}</td>
                  <td>{formatDate(b?.createdAt)}</td>
                  <td>{b?.createdBy?.name || "-"}</td>
                  {/* <td>{b?.updatedBy?.name || "-"}</td> */}
                  <td>
                    <span
                      className={`status ${
                        b.status === "confirmed"
                          ? "active"
                          : b.status === "pending"
                            ? "pending"
                            : b.status === "approval"
                              ? "pending2"
                              : b.status === "rejected"
                                ? "failed"
                                : ""
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td>
                    <div className="dots">
                      <span onClick={() => setViewId(b._id)}>
                        <NiOpenEye />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewItem && (
        <BookingCard
          key={viewItem._id}
          item={viewItem}
          modalOnly
          onViewClose={() => setViewId(null)}
          mood={mood}
          setAlert={setAlert}
        />
      )}
      <div className="pagination-wrapper">
        <div className="pagination-info">
          {rows.length > 0 ? (
            <>
              Showing <strong>{startIndex + 1}</strong>
              {" – "}
              <strong>
                {Math.min(startIndex + ITEMS_PER_PAGE, rows.length)}
              </strong>{" "}
              of <strong>{rows.length}</strong> records
            </>
          ) : (
            "No records found"
          )}
        </div>
        {totalPages > 1 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            setPage={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
};

export default Customers;
