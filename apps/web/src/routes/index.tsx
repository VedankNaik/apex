import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: MapView,
});

function MapView() {
  return (
    <div className="h-screen w-screen flex items-center justify-center bg-slate-900 text-white">
      <p className="text-lg">Map view — coming in ticket #10</p>
    </div>
  );
}
