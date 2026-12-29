-- Jobs created or re-priced through the form were saved without recalculating VAT.
UPDATE `Job` SET `vat` = ROUND(`value` * 0.07, 2) WHERE ABS(`vat` - `value` * 0.07) > 0.02;
