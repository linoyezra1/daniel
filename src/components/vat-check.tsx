export function VatCheck({
  checked,
  onChange,
  labor = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labor?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      <span>{labor ? "הוספת מע״מ (18%) על המחיר" : "המחיר כולל מע״מ"}</span>
    </label>
  );
}

/** Regular amounts default to before VAT. Labor defaults to the typed price, and the box adds VAT. */
export function includesVatFromCheck(checked: boolean, labor: boolean) {
  return labor ? !checked : checked;
}
