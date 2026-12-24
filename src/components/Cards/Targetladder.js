import React from "react";
import { formatCurrency } from "../Utils/FormatCurrency";

const TargetLadder = ({ slabs = [], agentSales }) => {
  const next = slabs.find((s) => !s.completed);

  return (
    <div className="target-ladder card">
      <div className="ladder-sales">
        <strong>Team Matching Business:</strong> ₹{formatCurrency(agentSales)}
      </div>

      {next ? (
        <div className="ladder-sales">
          <strong>Next Target (Level {next.level}):</strong> ₹
          {formatCurrency(next.current)} / ₹{formatCurrency(next.required)}{" "}
          <small>(unlocks at ₹{formatCurrency(next.unlockAt)})</small>
        </div>
      ) : (
        slabs.length > 0 && <div className="ladder-sales">All targets completed 🎉</div>
      )}
    </div>
  );
};

export default TargetLadder;