import { IonButton } from "@ionic/react";
import { useState } from "react";
import { AppSelect } from "./AppSelect";
import { ROOM_STATUS_OPTIONS, type Room, type RoomStatus } from "../types";

interface RoomFormState {
  roomNumber: string;
  roomType: string;
  airConditioned: boolean;
  floorNumber: string;
  maxOccupancy: string;
  status: RoomStatus;
  roomRent: string;
  notes: string;
}

interface RoomFormProps {
  room?: Room | null;
  onSubmit: (payload: {
    roomNumber: string;
    roomType: string;
    airConditioned: boolean;
    floorNumber: number;
    maxOccupancy: number;
    status: RoomStatus;
    roomRent: number;
    notes: string;
  }) => Promise<void>;
  onCancel: () => void;
}

const initialFormState = (room?: Room | null): RoomFormState => ({
  roomNumber: room?.roomNumber ?? "",
  roomType: room?.roomType ?? "",
  airConditioned: room?.airConditioned ?? false,
  floorNumber: String(room?.floorNumber ?? 1),
  maxOccupancy: String(room?.maxOccupancy ?? 2),
  status: room?.status ?? "AVAILABLE",
  roomRent: String(room?.roomRent ?? 0),
  notes: room?.notes ?? ""
});

export const RoomForm = ({ room, onSubmit, onCancel }: RoomFormProps) => {
  const [form, setForm] = useState<RoomFormState>(() => initialFormState(room));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isEdit = !!room;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        roomNumber: form.roomNumber,
        roomType: form.roomType,
        airConditioned: form.airConditioned,
        floorNumber: Number(form.floorNumber),
        maxOccupancy: Number(form.maxOccupancy),
        status: form.status,
        roomRent: Number(form.roomRent),
        notes: form.notes
      });
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to save room.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="stack-form" onSubmit={handleSubmit}>
      {error ? <div className="alert alert--danger">{error}</div> : null}
      <div className="form-grid">
        <label className="field">
          <span>Room Number</span>
          <input value={form.roomNumber} onChange={(event) => setForm({ ...form, roomNumber: event.target.value })} />
        </label>
        <label className="field">
          <span>Room Type</span>
          <input value={form.roomType} onChange={(event) => setForm({ ...form, roomType: event.target.value })} />
        </label>
        <div className="field">
          <span>Air Conditioning</span>
          <AppSelect value={form.airConditioned ? "AC" : "NON_AC"} onValueChange={(value) => setForm({ ...form, airConditioned: value === "AC" })} ariaLabel="Air conditioning" options={[{ value: "AC", label: "AC" }, { value: "NON_AC", label: "Non AC" }]} />
        </div>
        <div className="field">
          <span>Floor</span>
          <input type="number" min="0" value={form.floorNumber} onChange={(event) => setForm({ ...form, floorNumber: event.target.value })} />
        </div>
        <label className="field">
          <span>Max Occupancy</span>
          <input type="number" min="1" value={form.maxOccupancy} onChange={(event) => setForm({ ...form, maxOccupancy: event.target.value })} />
        </label>
        <div className="field">
          <span>Status</span>
          <AppSelect value={form.status} onValueChange={(status) => setForm({ ...form, status: status as RoomStatus })} ariaLabel="Room status" options={ROOM_STATUS_OPTIONS.map((status) => ({ value: status, label: status.replace("_", " ") }))} />
        </div>
        <label className="field">
          <span>Room Rent</span>
          <input type="number" min="0" step="0.01" value={form.roomRent} onChange={(event) => setForm({ ...form, roomRent: event.target.value })} />
        </label>
      </div>

      <label className="field">
        <span>Notes</span>
        <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={4} />
      </label>

      <div className="button-row">
        <IonButton type="submit" disabled={submitting}>
          {submitting ? "Saving..." : isEdit ? "Update Room" : "Create Room"}
        </IonButton>
        <IonButton fill="outline" color="medium" type="button" onClick={onCancel}>
          Cancel
        </IonButton>
      </div>
    </form>
  );
};
