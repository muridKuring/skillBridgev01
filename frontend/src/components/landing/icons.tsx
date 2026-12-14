type IconProps = { size?: number; className?: string };

export function ArrowRight({ size = 30, className }: IconProps) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 30 30"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <path
                d="M5 15H25M16.25 23.75L25 15L16.25 6.25"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

/** Logo "S" dari navbar asli. */
export function LogoMark({ className }: { className?: string }) {
    return (
        <svg viewBox="24 8 50 56" aria-hidden="true" className={className}>
            <path
                d="M49 9.4L72.8 23.4V34.6L50.4 22L37.8 29L72.8 47.2V48.6L49 62.6L25.2 48.6V37.4L47.6 50L60.2 43L25.2 24.8V23.4L49 9.4Z"
                fill="#000"
            />
        </svg>
    );
}
