import events from "virtual:fireballs";

export default function App() {
  return (
    <main className="band">
      <h1>Bolide events</h1>
      <p className="dek">
        {events.length.toLocaleString("en")} events. The React port is in progress.
      </p>
    </main>
  );
}
