import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
    children: ReactNode;
    fallbackTitle?: string;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('ErrorBoundary caught an error:', error, errorInfo);
    }

    public reset = () => {
        this.setState({ hasError: false, error: null });
    };

    public render() {
        if (this.state.hasError) {
            return (
                <div className="my-4 flex flex-col items-center justify-center space-y-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-8 text-center">
                    <div className="rounded-full bg-destructive/10 p-3 text-destructive">
                        <AlertTriangle className="size-6" />
                    </div>
                    <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-foreground">
                            {this.props.fallbackTitle ??
                                'Something went wrong displaying this section'}
                        </h4>
                        <p className="max-w-md text-xs text-muted-foreground">
                            {this.state.error?.message ??
                                'An unexpected error occurred.'}
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={this.reset}
                        className="gap-2 text-xs"
                    >
                        <RefreshCw className="size-3.5" /> Try Again
                    </Button>
                </div>
            );
        }

        return this.props.children;
    }
}
