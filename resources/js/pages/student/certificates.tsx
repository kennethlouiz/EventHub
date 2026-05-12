import { Head } from '@inertiajs/react';
import { 
    Award, 
    Download, 
    ExternalLink, 
    ShieldCheck, 
    Share2,
    Calendar,
    ChevronRight,
    FileText,
    Search
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    CardFooter
} from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Student", href: "/student/dashboard" },
    { title: "Certificates", href: "/student/certificates" },
];

interface Certificate {
    id: string;
    eventTitle: string;
    organization: string;
    dateEarned: string;
    category: string;
}

const DUMMY_CERTIFICATES: Certificate[] = [
    {
        id: "cert-1",
        eventTitle: "14th Bicol Youth Congress In Information Technology",
        organization: "Junior Philippine Computer Society",
        dateEarned: "April 23, 2026",
        category: "Academic",
    },
    {
        id: "cert-2",
        eventTitle: "Research Colloquium 2026",
        organization: "College of Computer Studies - Student Council",
        dateEarned: "February 12-13, 2026",
        category: "Academic",
    },
    {
        id: "cert-3",
        eventTitle: "Intramurals 2025",
        organization: "CSPC - Supreme Student Council",
        dateEarned: "November 29, 2025",
        category: "Sports",
    },
];

export default function Certificates() {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

    const filteredCertificates = DUMMY_CERTIFICATES.filter(cert => 
        cert.eventTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cert.organization.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Certificates" />
            
            <div className="flex flex-1 flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-sidebar-border pb-8">
                    <div className="space-y-2">
                        <h2 className="text-3xl font-bold tracking-tight">E-Certificates</h2>
                        <p className="text-muted-foreground">
                            Access and download certificates for all events youve successfully completed.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Search certificates..." 
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {filteredCertificates.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredCertificates.map((cert) => (
                            <Card key={cert.id} className="group overflow-hidden border-sidebar-border hover:shadow-lg transition-all">
                                <CardHeader className="bg-primary/5 border-b border-primary/10 pb-6 relative">
                                    <div className="bg-background p-3 rounded-full w-fit shadow-sm mb-2 group-hover:scale-110 transition-transform">
                                        <Award className="h-8 w-8 text-primary" />
                                    </div>
                                    {/* <Badge className="absolute top-4 right-4" variant="secondary">
                                        Verified
                                    </Badge> */}
                                    <CardTitle className="text-xl line-clamp-1">{cert.eventTitle}</CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {cert.organization}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6 space-y-4">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs uppercase font-bold">Issued on</p>
                                            <div className="flex items-center gap-1 font-medium">
                                                <Calendar className="h-3 w-3" />
                                                {cert.dateEarned}
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs uppercase font-bold">Category</p>
                                            <p className="font-medium">{cert.category}</p>
                                        </div>
                                    </div>
                                    {/* <div className="bg-muted p-2 rounded flex items-center justify-between text-[10px] font-mono">
                                        <span className="text-muted-foreground">ID: {cert.credentialId}</span>
                                        <ShieldCheck className="h-3 w-3 text-green-500" />
                                    </div> */}
                                </CardContent>
                                <CardFooter className="flex gap-2">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button variant="outline" size="sm" className="flex-1" onClick={() => setSelectedCert(cert)}>
                                                <ExternalLink className="mr-2 h-4 w-4" /> Preview
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-3xl overflow-hidden p-0">
                                            <div className="bg-stone-50 p-8 md:p-12 relative overflow-hidden text-center text-slate-800 font-serif">
                                                <div className="absolute inset-4 border-[12px] border-double border-slate-200" />
                                                <div className="absolute inset-8 border border-slate-300" />
                                                
                                                <div className="relative z-10 space-y-8">
                                                    <div className="flex justify-center mb-4">
                                                        <Award className="h-20 w-20 text-slate-400" />
                                                    </div>
                                                    
                                                    <div className="space-y-2">
                                                        <h4 className="text-lg tracking-[0.2em] uppercase font-bold text-slate-500">Certificate of Participation</h4>
                                                        <div className="h-px bg-slate-300 w-32 mx-auto" />
                                                    </div>

                                                    <p className="text-lg text-slate-600">This is to certify that</p>
                                                    
                                                    <h3 className="text-4xl font-bold text-slate-900 border-b-2 border-slate-900 inline-block px-8 py-2">
                                                        Kenneth Louis Bermido
                                                    </h3>

                                                    <p className="max-w-md mx-auto leading-relaxed text-slate-600 italic">
                                                        has actively participated in the <span className="font-bold not-italic">`"{selectedCert?.eventTitle}"`</span> organized by {selectedCert?.organization} held on {selectedCert?.dateEarned} via CSPC EventHub.
                                                    </p>

                                                    <div className="grid grid-cols-2 gap-12 pt-8">
                                                        <div className="space-y-2">
                                                            <div className="h-px bg-slate-400 w-full" />
                                                            <p className="text-sm font-bold">Event Organizer</p>
                                                            <p className="text-xs text-slate-500 italic">Digital Signature Verified</p>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <div className="h-px bg-slate-400 w-full" />
                                                            <p className="text-sm font-bold">University Admin</p>
                                                            <p className="text-xs text-slate-500 italic">Credential: {selectedCert?.credentialId}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="p-4 bg-background border-t flex justify-between gap-4">
                                                <Button variant="outline" onClick={() => setSelectedCert(null)}>Close</Button>
                                                <div className="flex gap-2">
                                                    <Button variant="secondary"><Share2 className="mr-2 h-4 w-4" /> Share</Button>
                                                    <Button><Download className="mr-2 h-4 w-4" /> Download PDF</Button>
                                                </div>
                                            </div>
                                        </DialogContent>
                                    </Dialog>
                                    <Button size="sm" className="flex-1">
                                        <Download className="mr-2 h-4 w-4" /> PDF
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="bg-muted p-6 rounded-full mb-4">
                            <FileText className="h-12 w-12 text-muted-foreground/50" />
                        </div>
                        <h3 className="text-xl font-semibold">No certificates found</h3>
                        <p className="text-muted-foreground max-w-sm mt-2 mb-6">
                            Attend more events and complete evaluations to earn your certificates.
                        </p>
                        <Button asChild>
                            <a href="/student/events" className="flex items-center">
                                Browse Events <ChevronRight className="ml-2 h-4 w-4" />
                            </a>
                        </Button>
                    </div>
                )}

                {/* <div className="mt-8 p-6 bg-blue-500/5 border border-blue-500/20 rounded-2xl flex flex-col md:flex-row items-center gap-6">
                    <div className="bg-blue-500/10 p-3 rounded-xl">
                        <ShieldCheck className="h-8 w-8 text-blue-500" />
                    </div>
                    <div className="flex-1 text-center md:text-left">
                        <h4 className="font-bold text-lg">Blockchain Verification</h4>
                        <p className="text-sm text-muted-foreground">
                            All certificates issued through CSPC EventHub are tamper-proof and include a unique QR code for instant employer verification.
                        </p>
                    </div>
                    <Button variant="link" className="text-blue-500 font-bold shrink-0">
                        Learn more about verification
                    </Button>
                </div> */}
            </div>
        </AppLayout>
    );
}