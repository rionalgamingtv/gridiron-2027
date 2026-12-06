!macro customInstall
  WriteRegStr HKCU "Software\Classes\AppUserModelId\com.gridironfranchise27.app" "DisplayName" "Gridiron Franchise 27"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\com.gridironfranchise27.app"
!macroend
