-- CreateTable
CREATE TABLE "TechnicianAssignmentTool" (
    "assignmentId" INTEGER NOT NULL,
    "toolId" INTEGER NOT NULL,

    CONSTRAINT "TechnicianAssignmentTool_pkey" PRIMARY KEY ("assignmentId","toolId")
);

-- AddForeignKey
ALTER TABLE "TechnicianAssignmentTool" ADD CONSTRAINT "TechnicianAssignmentTool_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "TechnicianAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechnicianAssignmentTool" ADD CONSTRAINT "TechnicianAssignmentTool_toolId_fkey" FOREIGN KEY ("toolId") REFERENCES "Tool"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
