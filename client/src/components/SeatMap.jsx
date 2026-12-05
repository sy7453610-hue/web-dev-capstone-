const SeatMap = ({ seats = [], selectedSeats = [], onToggle, busy = false }) => {
  const rows = seats.reduce((groups, seat) => {
    const row = seat.seatNumber.match(/^[A-Z]+/)?.[0] || "?";
    (groups[row] ||= []).push(seat);
    return groups;
  }, {});

  return (
    <div className="seat-map" aria-label="Choose your seats">
      <div className="screen-curve">STAGE / SCREEN</div>
      <div className="seat-grid">
        {Object.entries(rows).map(([row, rowSeats]) => (
          <div className="seat-row" key={row}>
            <span className="seat-row-label">{row}</span>
            {rowSeats.map(({ seatNumber, status }) => {
              const selected = selectedSeats.includes(seatNumber);
              const unavailable = status === "locked" || status === "booked";
              return (
                <button
                  type="button"
                  key={seatNumber}
                  className={`seat seat-${selected ? "selected" : unavailable ? status : "available"}`}
                  aria-label={`${seatNumber}, ${selected ? "selected" : status}`}
                  aria-pressed={selected}
                  disabled={busy || (unavailable && !selected)}
                  onClick={() => onToggle(seatNumber)}
                >
                  {seatNumber}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="seat-legend">
        <span><i className="seat-dot dot-available" />Available</span>
        <span><i className="seat-dot dot-selected" />Your seat</span>
        <span><i className="seat-dot dot-locked" />Temporarily held</span>
        <span><i className="seat-dot dot-booked" />Booked</span>
      </div>
    </div>
  );
};

export default SeatMap;
