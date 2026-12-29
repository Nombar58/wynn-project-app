-- CreateTable
CREATE TABLE `ProductGroup` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `isOther` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `ProductGroup_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `Job` ADD COLUMN `productGroupId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Job_productGroupId_idx` ON `Job`(`productGroupId`);

-- AddForeignKey
ALTER TABLE `Job` ADD CONSTRAINT `Job_productGroupId_fkey` FOREIGN KEY (`productGroupId`) REFERENCES `ProductGroup`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Starting groups
INSERT INTO `ProductGroup` (`id`, `name`, `isOther`) VALUES
  ('pg_beef_tallow', 'Beef Tallow', false),
  ('pg_bread_crumbs', 'Bread Crumbs', false),
  ('pg_gusset_bag', 'Gusset Bag', false),
  ('pg_chicken_oil', 'Chicken Oil', false),
  ('pg_pallet', 'พาเลท', false),
  ('pg_basket', 'ตะกร้าพลาสติก', false),
  ('pg_box', 'กล่อง/ลังพลาสติก', false),
  ('pg_sensor', 'เซนเซอร์', false),
  ('pg_locker', 'ล็อกเกอร์', false),
  ('pg_lab', 'วัสดุ/เฟอร์นิเจอร์ห้องแล็บ', false),
  ('pg_other', 'อื่นๆ', true);

-- Group the product jobs imported from the original sheet. Titles not listed stay NULL (ungrouped).
UPDATE `Job` SET `productGroupId` = 'pg_beef_tallow' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Beef Tallow',
  'Beef Tallow 30 Ton',
  'Purifty Beef Tallow',
  'Purify Edible Beef Tallow',
  'TALLOW (INB)'
);
UPDATE `Job` SET `productGroupId` = 'pg_bread_crumbs' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Bread Crumbs'
);
UPDATE `Job` SET `productGroupId` = 'pg_gusset_bag' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Gusset Bag',
  'Gusset Bag 0.069 mm'
);
UPDATE `Job` SET `productGroupId` = 'pg_chicken_oil' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Chicken Oil'
);
UPDATE `Job` SET `productGroupId` = 'pg_pallet' WHERE `type` = 'PRODUCT' AND `title` IN (
  'New Pallet CWL TOP',
  'PALLET PROTOTYPE MODEL 737D',
  'Pallet 500D',
  'Pallet J00A',
  'Pallet J00A PPIC'
);
UPDATE `Job` SET `productGroupId` = 'pg_basket' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Blue Plastic Basket',
  'Dark Blue Plastic Basket',
  'Gray Plastic Basket'
);
UPDATE `Job` SET `productGroupId` = 'pg_box' WHERE `type` = 'PRODUCT' AND `title` IN (
  'BOX Plastic',
  'PLASTIC BOX ,TYPE',
  'PPIC Plastic BOX',
  'Plastic Box',
  'Plastic Crate (Solid Type), Model B2 Complete With lid B2L',
  'Plastic crate (solid type) , model B2 complete with lid B2L (P00129)',
  'TP-BOX #391'
);
UPDATE `Job` SET `productGroupId` = 'pg_sensor' WHERE `type` = 'PRODUCT' AND `title` IN (
  '"TEDEA" Loadcell',
  'Photoelectric Retro-Reflective Sensor G6',
  'Proximity : E2E-X4B1TL12  5M'
);
UPDATE `Job` SET `productGroupId` = 'pg_locker' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Locker cabinet'
);
UPDATE `Job` SET `productGroupId` = 'pg_lab' WHERE `type` = 'PRODUCT' AND `title` IN (
  'Renovation Cost-Furniture for Chemical Laboratory',
  'Renovation Cost-Furniture for ChemicalLaboratory',
  'Renovation Cost-Furniture for Materials &Equipment',
  'Renovation Cost-Furniture for Micro Laboratory',
  'Renovation Cost-Micro Laboratory-Materials &Equipment'
);
UPDATE `Job` SET `productGroupId` = 'pg_other' WHERE `type` = 'PRODUCT' AND `title` IN (
  '04K-WP-X80 Wypall X80 Kimberly-Clark (30''s x 8 packs)',
  'ADDA',
  'Air Condition',
  'BLUE WATER HOES',
  'Baader2:Smart Line Module SIEMENS',
  'Barrel Heater (200L)',
  'Blender attachment',
  'Blue water hose',
  'Butterfly Valve',
  'CASSA Extra Thcik Stainless steel Shoe Rack',
  'CIRN GLUTEN',
  'Clear acrylic',
  'Controller DamperSWP-S815-022-12/12-HL-P',
  'Corn Gluten',
  'Cut resistant gloves PU-DYN-B',
  'Decorative Frosted',
  'Deposit container',
  'Electromagnetic motor control box assembly',
  'Fiber Glass long Tape Rule Handyman',
  'Flat Heater wire',
  'HAFELE Soft-Close Concealed Hinges',
  'HAIER 4 Door Refrigerator',
  'Hudraulic Oil',
  'Hydraulic Oil',
  'Hydraulic Oil 18L',
  'Industrial Exhaust Fan',
  'LA Bicycle',
  'LACKO OUTDOOR TABLE AND CHAIR SET',
  'Mini Curved Brass Wire Brush,Stainless Ice Scoops,Sillicone rubber sheet,Sunny Sealed Lead Acid Battery',
  'Mitsubishi  MMSF-QRV-3.7KW-4P-L',
  'OKURA CRA-4 6-ton polyurethane wheeled machine mover',
  'POLYCARBONATE COVER',
  'Plastic Plates 7 Inches',
  'Plastic Plates 7 Inches (50 pcs)',
  'Plastic plates, 7 inches',
  'QPLUS Wall USB',
  'Rectangular pedal-operated trash can, 34 liters, Gray',
  'S9160GXH-V12CE',
  'SQUARE TUBE SS304',
  'SYNDOME ATOM 800I-LED UPS 850VA480W',
  'Seiko 16-inch wall',
  'Shoehorn',
  'Smart Line Module',
  'Stainless Steel Sign',
  'Stainless steel handle,ORBIT OBMB Multi-Band Pipe Clamp, 10 M.',
  'Sterilization indicator tape',
  'Sterilization indicator tape Steam',
  'TOA Gray Primer G2010',
  'Terrafloor-UR1,KINGTONY 33-piece heavy-duty socket set',
  'Trolley with tape for marking lines',
  'VIHALS tbl 125 x 74 white AP 4 Seats',
  'VIHALS tbl tp',
  'ถุงขยะสีดำ'
);
