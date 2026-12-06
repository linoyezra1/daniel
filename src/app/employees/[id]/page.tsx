"use client";

import { useParams } from "next/navigation";
import { EmployeeDetailView } from "@/components/employees/employee-detail-view";

export default function EmployeePage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return <EmployeeDetailView key={id} id={id} />;
}
