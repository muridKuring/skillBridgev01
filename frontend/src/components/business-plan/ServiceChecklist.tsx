import Checkbox from '../ui/Checkbox';

export default function ServiceChecklist({ services }: { services: string[] }) {
  return (
    <div className="space-y-2">
      {services.map((service) => (
        <Checkbox
          key={service}
          checked
          label={service}
          readOnly
        />
      ))}
    </div>
  );
}
