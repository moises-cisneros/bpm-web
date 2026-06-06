#!/usr/bin/env bash
# check-css-tokens.sh — Detecta colores hex hardcodeados en archivos SCSS de componentes bpm-web
# Uso: bash .github/copilot/skills/design-audit/scripts/check-css-tokens.sh

SRC_DIR="src/app"
ISSUES=0

echo "===== FlowGov Web — CSS Token Compliance Audit ====="
echo ""

# Buscar valores hex hardcodeados (#xxxxxx o #xxx) en archivos SCSS de componentes
# Excluir _variables.scss que sí puede tener los valores base
for file in $(find "$SRC_DIR" -name "*.scss" ! -name "_variables.scss" ! -name "_components.scss"); do
  
  hex_matches=$(grep -nE '#[0-9A-Fa-f]{3,8}' "$file" 2>/dev/null)
  
  if [ -n "$hex_matches" ]; then
    echo "⚠️  $file"
    echo "$hex_matches" | while read -r match; do
      echo "  Line $match → replace with CSS token (var(--...))"
    done
    ISSUES=$((ISSUES + $(echo "$hex_matches" | wc -l)))
    echo ""
  fi
done

echo ""
echo "===== Swal.fire() Direct Usage Check ====="
for file in $(find "$SRC_DIR" -name "*.ts" ! -name "confirmation-dialog.service.ts"); do
  swal_matches=$(grep -n "Swal\.fire\|sweetalert2" "$file" 2>/dev/null)
  
  if [ -n "$swal_matches" ]; then
    echo "❌ VIOLATION in $file:"
    echo "$swal_matches" | while read -r match; do
      echo "  Line $match → Use ConfirmationDialogService instead of Swal.fire() directly"
    done
    ISSUES=$((ISSUES + 1))
    echo ""
  fi
done

echo ""
echo "===== Lucide Icon pick() Check ====="
if grep -q "LucideAngularModule" "src/app/app.config.ts" 2>/dev/null; then
  if grep -q "\.pick(" "src/app/app.config.ts"; then
    echo "  ✅ LucideAngularModule uses pick() — tree-shaking enabled"
  else
    echo "  ❌ LucideAngularModule imported without pick() — bundle size issue!"
    ISSUES=$((ISSUES + 1))
  fi
fi

echo ""
echo "===== Audit Summary ====="
if [ "$ISSUES" -eq 0 ]; then
  echo "✅ No UI design violations found."
else
  echo "❌ Found $ISSUES design issue(s). Please review the above."
fi

exit $ISSUES
