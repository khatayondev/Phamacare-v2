import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Search, Plus, Eye, FileText, Clock, CheckCircle, Loader2, Minus, Printer, Receipt, UserPlus } from "lucide-react";
import { medicineAPI, patientAPI, prescriptionAPI } from "../utils/api";
import { useAuth } from "./AuthProvider";
import { addAuditLog } from "../utils/audit";

interface Prescription {
  id: string;
  prescription_number: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  pharmacistId: string;
  pharmacistName: string;
  items: Array<{
    medicineId: string;
    medicineName: string;
    quantity: number;
    price: number;
    dosage?: string;
    instructions?: string;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  status: "Pending" | "Paid" | "Dispensed";
  notes?: string;
  isWalkIn?: boolean;
  created_at: string;
  updated_at: string;
}

interface Medicine {
  id: string;
  name: string;
  price: number;
  stock: number;
}

interface Patient {
  id: string;
  name: string;
  phone: string;
}

export function PrescriptionManagement() {
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [newPrescription, setNewPrescription] = useState({
    patientId: "",
    isWalkIn: false,
    walkInCustomer: {
      name: "",
      phone: ""
    },
    notes: "",
    items: [] as Array<{
      medicineId: string;
      medicineName: string;
      quantity: number;
      price: number;
      dosage: string;
      instructions: string;
    }>
  });

  const [currentItem, setCurrentItem] = useState({
    medicineId: "",
    quantity: 1,
    dosage: "",
    instructions: ""
  });

  useEffect(() => {
    fetchData();

    // Listen for data updates from other components
    const handlePatientsUpdated = () => fetchData();
    const handleMedicinesUpdated = () => fetchData();
    const handlePrescriptionsUpdated = (event: CustomEvent) => {
      setPrescriptions(event.detail);
    };

    window.addEventListener('patientsUpdated', handlePatientsUpdated);
    window.addEventListener('medicinesUpdated', handleMedicinesUpdated);
    window.addEventListener('prescriptionsUpdated', handlePrescriptionsUpdated as EventListener);
    
    return () => {
      window.removeEventListener('patientsUpdated', handlePatientsUpdated);
      window.removeEventListener('medicinesUpdated', handleMedicinesUpdated);
      window.removeEventListener('prescriptionsUpdated', handlePrescriptionsUpdated as EventListener);
    };
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [medicinesData, patientsData, prescriptionsData] = await Promise.all([
        medicineAPI.getAll(),
        patientAPI.getAll(),
        prescriptionAPI.getAll()
      ]);
      setMedicines(medicinesData);
      setPatients(patientsData);
      setPrescriptions(prescriptionsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const addItemToPrescription = () => {
    const medicine = medicines.find(m => m.id === currentItem.medicineId);
    if (!medicine) return;

    const newItem = {
      medicineId: medicine.id,
      medicineName: medicine.name,
      quantity: currentItem.quantity,
      price: medicine.price,
      dosage: currentItem.dosage,
      instructions: currentItem.instructions
    };

    setNewPrescription(prev => ({
      ...prev,
      items: [...prev.items, newItem]
    }));

    setCurrentItem({ 
      medicineId: "", 
      quantity: 1, 
      dosage: "", 
      instructions: "" 
    });
  };

  const removeItemFromPrescription = (index: number) => {
    setNewPrescription(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const calculateTotal = () => {
    return (newPrescription.items || []).reduce((sum, item) => sum + ((item?.price || 0) * (item?.quantity || 0)), 0);
  };

  const generatePrescriptionNumber = () => {
    const existingPrescriptions = JSON.parse(localStorage.getItem('prescriptions') || '[]');
    const count = existingPrescriptions.length + 1;
    return `RX-${String(count).padStart(4, '0')}`;
  };

  const generateOrderNumber = () => {
    const existingPrescriptions = JSON.parse(localStorage.getItem('prescriptions') || '[]');
    const walkInCount = existingPrescriptions.filter((p: any) => p.isWalkIn).length + 1;
    return `ORD-${String(walkInCount).padStart(4, '0')}`;
  };

  const handleCreatePrescription = async () => {
    try {
      setIsSubmitting(true);
      let patientName, patientPhone, patientId;
      
      if (newPrescription.isWalkIn) {
        patientName = newPrescription.walkInCustomer.name;
        patientPhone = newPrescription.walkInCustomer.phone;
        patientId = `walk-in-${Date.now()}`;
      } else {
        const selectedPatient = patients.find(p => p.id === newPrescription.patientId);
        patientName = selectedPatient?.name || "";
        patientPhone = selectedPatient?.phone || "";
        patientId = newPrescription.patientId;
      }

      const subtotal = calculateTotal();
      const tax = subtotal * 0.08; // 8% tax
      const total = subtotal + tax;
      
      const prescriptionData: Prescription = {
        id: crypto.randomUUID(),
        prescription_number: newPrescription.isWalkIn 
          ? generateOrderNumber() 
          : generatePrescriptionNumber(),
        patientId: patientId,
        patientName: patientName,
        patientPhone: patientPhone,
        pharmacistId: user?.id || "unknown",
        pharmacistName: user?.name || "Unknown Pharmacist",
        items: newPrescription.items,
        subtotal: subtotal,
        tax: tax,
        total: total,
        status: "Pending",
        notes: newPrescription.notes,
        isWalkIn: newPrescription.isWalkIn,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      } as any;

      // Save to persistent API
      console.log('Creating prescription:', prescriptionData);
      const createdPrescription = await prescriptionAPI.create(prescriptionData);
      console.log('Prescription created via API:', createdPrescription);
      
      // Add audit log
      addAuditLog(
        newPrescription.isWalkIn ? 'Walk-in Sale Created' : 'Prescription Created',
        `${newPrescription.isWalkIn ? 'Order' : 'Prescription'} ${prescriptionData.prescription_number} for ${patientName} - Total: ₵${total.toFixed(2)} (${prescriptionData.items.length} items)`,
        user?.name,
        'Prescription'
      );
      
      // Update local state
      const updatedPrescriptions = [createdPrescription, ...prescriptions];
      setPrescriptions(updatedPrescriptions);
      
      // Trigger a custom event to notify other components
      console.log('Dispatching prescriptionCreated event with:', createdPrescription);
      window.dispatchEvent(new CustomEvent('prescriptionCreated', { 
        detail: createdPrescription 
      }));
      
      setIsAddDialogOpen(false);
      setNewPrescription({
        patientId: "",
        isWalkIn: false,
        walkInCustomer: {
          name: "",
          phone: ""
        },
        notes: "",
        items: []
      });
    } catch (error) {
      console.error('Error creating prescription:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintSimpleBill = (prescription: Prescription) => {
    const billContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Bill - ${prescription.prescription_number}</title>
        <style>
          body { 
            font-family: 'Courier New', monospace; 
            margin: 20px; 
            line-height: 1.6;
            text-align: center;
          }
          .header { 
            border-bottom: 2px solid #000; 
            padding-bottom: 15px; 
            margin-bottom: 25px; 
          }
          .bill-info {
            margin: 20px 0;
            font-size: 16px;
          }
          .total-amount {
            font-size: 24px;
            font-weight: bold;
            margin: 20px 0;
            border: 2px solid #000;
            padding: 15px;
          }
          .footer {
            margin-top: 30px;
            border-top: 1px solid #000;
            padding-top: 15px;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>PHARMACARE MANAGEMENT SYSTEM</h2>
          <h3>${(prescription as any).isWalkIn ? 'SALES BILL' : 'PRESCRIPTION BILL'}</h3>
        </div>
        
        <div class="bill-info">
          <div><strong>${(prescription as any).isWalkIn ? 'Order Number:' : 'Prescription Code:'}</strong> ${prescription.prescription_number}</div>
          <div><strong>Date:</strong> ${new Date(prescription.created_at).toLocaleDateString()}</div>
          <div><strong>Time:</strong> ${new Date(prescription.created_at).toLocaleTimeString()}</div>
          <div><strong>Customer:</strong> ${prescription.patientName}</div>
          <div><strong>Phone:</strong> ${prescription.patientPhone}</div>
          <div><strong>Pharmacist:</strong> ${prescription.pharmacistName}</div>
        </div>
        
        <div class="total-amount">
          <div>TOTAL AMOUNT</div>
          <div>₵${prescription.total.toFixed(2)}</div>
        </div>
        
        <div class="footer">
          <p>Please present this bill to the accountant for payment processing.</p>
          <p>Keep this bill as proof of your ${(prescription as any).isWalkIn ? 'purchase' : 'prescription'}.</p>
          <p>Thank you for choosing PharmaCare!</p>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(billContent);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      
      // Add audit log
      addAuditLog(
        'Bill Printed',
        `Printed bill for ${prescription.isWalkIn ? 'order' : 'prescription'} ${prescription.prescription_number} - ${prescription.patientName}`,
        user?.name,
        'Prescription'
      );
    }
  };

  const handlePrintOrderSlip = (prescription: Prescription) => {
    const orderSlipContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Order Slip - ${prescription.prescription_number}</title>
        <style>
          body { 
            font-family: 'Courier New', monospace; 
            margin: 20px; 
            line-height: 1.4;
          }
          .header { 
            text-align: center; 
            border-bottom: 2px solid #000; 
            padding-bottom: 10px; 
            margin-bottom: 20px; 
          }
          .section { 
            margin-bottom: 20px; 
          }
          .label { 
            font-weight: bold; 
            display: inline-block; 
            width: 120px; 
          }
          .items-table { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 10px 0; 
          }
          .items-table th, .items-table td { 
            border: 1px solid #000; 
            padding: 8px; 
            text-align: left; 
          }
          .items-table th { 
            background-color: #f0f0f0; 
            font-weight: bold; 
          }
          .total-section { 
            border-top: 2px solid #000; 
            padding-top: 10px; 
            text-align: right; 
          }
          .footer {
            margin-top: 30px;
            border-top: 1px solid #000;
            padding-top: 10px;
            text-align: center;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>PHARMACARE MANAGEMENT SYSTEM</h2>
          <h3>PRESCRIPTION ORDER SLIP</h3>
        </div>
        
        <div class="section">
          <div><span class="label">Order Number:</span> ${prescription.prescription_number}</div>
          <div><span class="label">Date:</span> ${new Date(prescription.created_at).toLocaleDateString()}</div>
          <div><span class="label">Time:</span> ${new Date(prescription.created_at).toLocaleTimeString()}</div>
        </div>
        
        <div class="section">
          <h4>PATIENT INFORMATION</h4>
          <div><span class="label">Name:</span> ${prescription.patientName}</div>
          <div><span class="label">Phone:</span> ${prescription.patientPhone}</div>
        </div>
        
        <div class="section">
          <h4>PHARMACIST INFORMATION</h4>
          <div><span class="label">Name:</span> ${prescription.pharmacistName}</div>
        </div>
        
        <div class="section">
          <h4>PRESCRIPTION ITEMS</h4>
          <table class="items-table">
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Quantity</th>
                <th>Dosage</th>
                <th>Instructions</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${prescription.items.map(item => `
                <tr>
                  <td>${item.medicineName}</td>
                  <td>${item.quantity}</td>
                  <td>${item.dosage || 'N/A'}</td>
                  <td>${item.instructions || 'N/A'}</td>
                  <td>₵${item.price.toFixed(2)}</td>
                  <td>₵${(item.price * item.quantity).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="total-section">
          <div><strong>Subtotal: ₵${prescription.subtotal.toFixed(2)}</strong></div>
          <div><strong>Tax (8%): ₵${prescription.tax.toFixed(2)}</strong></div>
          <div style="font-size: 18px; margin-top: 10px;"><strong>TOTAL: ₵${prescription.total.toFixed(2)}</strong></div>
        </div>
        
        ${prescription.notes ? `
          <div class="section">
            <h4>ADDITIONAL NOTES</h4>
            <p>${prescription.notes}</p>
          </div>
        ` : ''}
        
        <div class="footer">
          <p>Status: ${prescription.status}</p>
          <p>This is a computer-generated order slip.</p>
          <p>Please present this slip to the accountant for payment processing.</p>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(orderSlipContent);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      
      // Add audit log
      addAuditLog(
        'Order Slip Printed',
        `Printed order slip for ${prescription.isWalkIn ? 'order' : 'prescription'} ${prescription.prescription_number} - ${prescription.patientName}`,
        user?.name,
        'Prescription'
      );
    }
  };

  const handleViewPrescription = (prescription: Prescription) => {
    setSelectedPrescription(prescription);
    setIsViewDialogOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Pending": return "destructive";
      case "Paid": return "default";
      case "Dispensed": return "secondary";
      default: return "outline";
    }
  };

  // Filter prescriptions based on search term
  const filteredPrescriptions = (prescriptions || []).filter(prescription =>
    prescription?.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    prescription?.prescription_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    prescription?.patientPhone?.includes(searchTerm)
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p>Loading prescriptions...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Prescriptions</CardTitle>
            <FileText className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(prescriptions || []).length}</div>
            <p className="text-xs text-muted-foreground">All time prescriptions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm text-muted-foreground">Pending Payment</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {(prescriptions || []).filter(p => p?.status === "Pending").length}
            </div>
            <p className="text-xs text-muted-foreground">Awaiting payment</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm text-muted-foreground">Ready for Pickup</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {prescriptions.filter(p => p.status === "Paid").length}
            </div>
            <p className="text-xs text-muted-foreground">Payment completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm text-muted-foreground">Today's Revenue</CardTitle>
            <FileText className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₵{(prescriptions || [])
                .filter(p => p?.created_at && p.created_at.split('T')[0] === new Date().toISOString().split('T')[0])
                .reduce((sum, p) => sum + (p?.total || 0), 0)
                .toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Today's prescriptions</p>
          </CardContent>
        </Card>
      </div>

      {/* Prescription Management */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <CardTitle>Prescription Management</CardTitle>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Prescription
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {newPrescription.isWalkIn ? 'Process Walk-in Sale' : 'Create New Prescription'}
                  </DialogTitle>
                  <DialogDescription>
                    {newPrescription.isWalkIn 
                      ? 'Process a direct sale to a walk-in customer.'
                      : 'Create a prescription for a patient with medicine details and dosage instructions.'
                    }
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-6">
                  {/* Customer Type Selection */}
                  <div className="flex items-center space-x-4 p-4 border rounded-lg bg-gray-50">
                    <input
                      type="radio"
                      id="registered"
                      name="customerType"
                      checked={!newPrescription.isWalkIn}
                      onChange={() => setNewPrescription({...newPrescription, isWalkIn: false, patientId: "", walkInCustomer: {name: "", phone: ""}})}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="registered" className="cursor-pointer">Registered Patient</Label>
                    
                    <input
                      type="radio"
                      id="walkin"
                      name="customerType"
                      checked={newPrescription.isWalkIn}
                      onChange={() => setNewPrescription({...newPrescription, isWalkIn: true, patientId: "", walkInCustomer: {name: "", phone: ""}})}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="walkin" className="cursor-pointer">Walk-in Customer</Label>
                  </div>

                  {/* Patient/Customer Selection */}
                  {!newPrescription.isWalkIn ? (
                    <div>
                      <Label htmlFor="patientSelect">Select Patient</Label>
                      <Select value={newPrescription.patientId} onValueChange={(value) => setNewPrescription({...newPrescription, patientId: value})}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select patient" />
                        </SelectTrigger>
                        <SelectContent>
                          {(patients || []).map(patient => (
                            <SelectItem key={patient.id} value={patient.id}>
                              {patient.name} - {patient.phone}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="walkInName">Customer Name</Label>
                        <Input
                          id="walkInName"
                          placeholder="Enter customer name"
                          value={newPrescription.walkInCustomer.name}
                          onChange={(e) => setNewPrescription({
                            ...newPrescription,
                            walkInCustomer: {...newPrescription.walkInCustomer, name: e.target.value}
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="walkInPhone">Customer Phone</Label>
                        <Input
                          id="walkInPhone"
                          placeholder="Enter customer phone number"
                          value={newPrescription.walkInCustomer.phone}
                          onChange={(e) => setNewPrescription({
                            ...newPrescription,
                            walkInCustomer: {...newPrescription.walkInCustomer, phone: e.target.value}
                          })}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <Label>Add Medicines</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                      <Select value={currentItem.medicineId} onValueChange={(value) => setCurrentItem({...currentItem, medicineId: value})}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select medicine" />
                        </SelectTrigger>
                        <SelectContent>
                          {(medicines || []).filter(m => m?.stock > 0).map(medicine => (
                            <SelectItem key={medicine.id} value={medicine.id}>
                              {medicine.name} - ₵{medicine.price.toFixed(2)} (Stock: {medicine.stock})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Input 
                          type="number" 
                          min="1"
                          placeholder="Qty"
                          value={currentItem.quantity}
                          onChange={(e) => setCurrentItem({...currentItem, quantity: parseInt(e.target.value) || 1})}
                        />
                        <Input 
                          placeholder="Dosage"
                          value={currentItem.dosage}
                          onChange={(e) => setCurrentItem({...currentItem, dosage: e.target.value})}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Input 
                          placeholder="Instructions (e.g., Take 1 tablet twice daily after meals)"
                          value={currentItem.instructions}
                          onChange={(e) => setCurrentItem({...currentItem, instructions: e.target.value})}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Button 
                          type="button" 
                          onClick={addItemToPrescription}
                          disabled={!currentItem.medicineId || !currentItem.dosage || !currentItem.instructions}
                          className="w-full"
                        >
                          Add Medicine
                        </Button>
                      </div>
                    </div>
                  </div>

                  {newPrescription.items.length > 0 && (
                    <div>
                      <Label>Prescription Items</Label>
                      <div className="border rounded-lg mt-2">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Medicine</TableHead>
                              <TableHead>Qty</TableHead>
                              <TableHead>Dosage</TableHead>
                              <TableHead>Instructions</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {newPrescription.items.map((item, index) => (
                              <TableRow key={index}>
                                <TableCell>{item.medicineName}</TableCell>
                                <TableCell>{item.quantity}</TableCell>
                                <TableCell>{item.dosage}</TableCell>
                                <TableCell className="max-w-48 truncate">{item.instructions}</TableCell>
                                <TableCell>₵{(item.price * item.quantity).toFixed(2)}</TableCell>
                                <TableCell>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => removeItemFromPrescription(index)}
                                  >
                                    <Minus className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <div className="p-4 border-t">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">Total Amount:</span>
                            <span className="text-xl font-bold">₵{calculateTotal().toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="notes">Additional Notes</Label>
                    <Textarea 
                      id="notes" 
                      placeholder="Any additional notes or instructions for this prescription..."
                      value={newPrescription.notes}
                      onChange={(e) => setNewPrescription({...newPrescription, notes: e.target.value})}
                    />
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleCreatePrescription}
                    disabled={isSubmitting || 
                      (!newPrescription.isWalkIn && !newPrescription.patientId) || 
                      (newPrescription.isWalkIn && (!newPrescription.walkInCustomer.name || !newPrescription.walkInCustomer.phone)) ||
                      newPrescription.items.length === 0}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating Prescription...
                      </>
                    ) : (
                      `${newPrescription.isWalkIn ? 'Process Sale' : 'Create Prescription'} - ₵${calculateTotal().toFixed(2)}`
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button
              variant="outline"
              onClick={() => {
                setNewPrescription({
                  ...newPrescription,
                  isWalkIn: true,
                  patientId: ""
                });
                setIsAddDialogOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Walk-in Sale
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search prescriptions by patient name, phone, or prescription ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prescription ID</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(filteredPrescriptions || []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2">
                        <FileText className="h-8 w-8 text-gray-400" />
                        <p className="text-muted-foreground">No prescriptions found</p>
                        <p className="text-sm text-muted-foreground">Create your first prescription to get started</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  (filteredPrescriptions || []).map((prescription) => (
                    <TableRow key={prescription.id}>
                      <TableCell className="font-medium">{prescription?.prescription_number || 'N/A'}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{prescription?.patientName || 'Unknown'}</p>
                          <p className="text-sm text-muted-foreground">{prescription?.patientPhone || 'N/A'}</p>
                        </div>
                      </TableCell>
                      <TableCell>{prescription?.items?.length || 0} items</TableCell>
                      <TableCell>₵{(prescription?.total || 0).toFixed(2)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(prescription?.status || 'Unknown') as any}>
                          {prescription?.status || 'Unknown'}
                        </Badge>
                      </TableCell>
                      <TableCell>{prescription?.created_at ? new Date(prescription.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleViewPrescription(prescription)}
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handlePrintSimpleBill(prescription)}
                            title="Print Simple Bill"
                          >
                            <Receipt className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handlePrintOrderSlip(prescription)}
                            title="Print Detailed Order Slip"
                          >
                            <Printer className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Prescription Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prescription Details</DialogTitle>
            <DialogDescription>
              {selectedPrescription?.prescription_number}
            </DialogDescription>
          </DialogHeader>
          {selectedPrescription && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Patient Information</Label>
                  <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                    <p className="font-medium">{selectedPrescription.patientName}</p>
                    <p className="text-sm text-muted-foreground">{selectedPrescription.patientPhone}</p>
                  </div>
                </div>
                <div>
                  <Label>Pharmacist Information</Label>
                  <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                    <p className="font-medium">{selectedPrescription.pharmacistName}</p>
                    <p className="text-sm text-muted-foreground">Created: {new Date(selectedPrescription.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              <div>
                <Label>Prescription Items</Label>
                <div className="border rounded-lg mt-2">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Medicine</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>Dosage</TableHead>
                        <TableHead>Instructions</TableHead>
                        <TableHead>Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPrescription.items.map((item, index) => (
                        <TableRow key={index}>
                          <TableCell>{item.medicineName}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.dosage}</TableCell>
                          <TableCell className="max-w-48">{item.instructions}</TableCell>
                          <TableCell>₵{(item.price * item.quantity).toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="p-4 border-t bg-gray-50">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span>₵{selectedPrescription.subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tax (8%):</span>
                        <span>₵{selectedPrescription.tax.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-lg">
                        <span>Total:</span>
                        <span>₵{selectedPrescription.total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {selectedPrescription.notes && (
                <div>
                  <Label>Additional Notes</Label>
                  <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                    <p>{selectedPrescription.notes}</p>
                  </div>
                </div>
              )}

              <div>
                <Label>Status</Label>
                <div className="mt-2">
                  <Badge variant={getStatusColor(selectedPrescription.status) as any}>
                    {selectedPrescription.status}
                  </Badge>
                </div>
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={() => handlePrintSimpleBill(selectedPrescription)}
                  className="flex-1"
                >
                  <Receipt className="h-4 w-4 mr-2" />
                  Print Bill
                </Button>
                <Button 
                  onClick={() => handlePrintOrderSlip(selectedPrescription)}
                  variant="outline"
                  className="flex-1"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print Order Slip
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setIsViewDialogOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}