import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({ variant = 'primary', className, type, ...props }: ButtonProps) {
  const variantClass =
    variant === 'secondary' ? 'secondary' : variant === 'ghost' ? 'btn-ghost' : '';
  const classes = ['ui-button', variantClass, className].filter(Boolean).join(' ');
  return <button type={type ?? 'button'} className={classes} {...props} />;
}
