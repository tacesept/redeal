import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export function Photo({
  src,
  alt,
  className = "",
  eager = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 950px) 50vw, 33vw",
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
  sizes?: string;
}) {
  return (
    <div className={`photo ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized
        preload={eager}
      />
    </div>
  );
}

export function Field({
  label,
  children,
  help,
}: {
  label: string;
  children: ReactNode;
  help?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {help && <small>{help}</small>}
    </label>
  );
}

export function Select({
  name,
  options,
  value,
  placeholder,
  required,
}: {
  name: string;
  options: readonly string[];
  value?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <select name={name} defaultValue={value ?? ""} required={required}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function Badge({ value }: { value: string }) {
  return (
    <span className={`badge badge-${value.toLowerCase()}`}>
      {value.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Stats({ items }: { items: Array<[string, number]> }) {
  return (
    <dl className="stats">
      {items.map(([label, value]) => (
        <div className="panel" key={label}>
          <dt>{label}</dt>
          <dd>{value.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Workspace({
  links,
  children,
}: {
  links: Array<[string, string]>;
  children: ReactNode;
}) {
  return (
    <div className="container workspace">
      <nav aria-label="Workspace" className="workspace-nav">
        {links.map(([href, label]) => (
          <Link key={href} href={href}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
