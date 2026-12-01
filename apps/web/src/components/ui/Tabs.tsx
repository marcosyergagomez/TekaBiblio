export type TabOption<T extends string> = {
  id: T;
  label: string;
  testId?: string;
};

export type TabsProps<T extends string> = {
  ariaLabel: string;
  tabs: TabOption<T>[];
  active: T;
  onChange: (id: T) => void;
  className?: string;
};

export function Tabs<T extends string>({
  ariaLabel,
  tabs,
  active,
  onChange,
  className,
}: TabsProps<T>) {
  const classes = ['tabs', className].filter(Boolean).join(' ');
  return (
    <div className={classes} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="tab"
          role="tab"
          aria-selected={active === tab.id}
          data-testid={tab.testId}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
