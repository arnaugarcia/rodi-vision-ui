# Xcode collapses compile sources that share a basename; Expo may also skip
# duplicates by inode. ReactCodegen then loses rnscreens Props.o → undefined
# RNSScreenProps. Copy rnscreens sources to unique basenames and force-add them
# to the ReactCodegen Sources phase (xcodeproj#add_file_reference is not enough).

require 'digest'
require 'fileutils'
require 'set'

COLLIDING = %w[
  Props.cpp
  ShadowNodes.cpp
  States.cpp
  EventEmitters.cpp
  ComponentDescriptors.cpp
].freeze

def fix_react_codegen_sources!(installer)
  project = installer.pods_project
  target = project.targets.find { |t| t.name == 'ReactCodegen' }
  unless target
    Pod::UI.puts '[fix-react-codegen] ReactCodegen target not found — skip'
    return
  end

  sources_phase = target.source_build_phase
  flags = nil
  sources_phase.files.each do |bf|
    next unless bf.file_ref&.path&.end_with?('.cpp')
    settings = bf.settings
    next unless settings.is_a?(Hash) && settings['COMPILER_FLAGS']
    flags = settings['COMPILER_FLAGS']
    break
  end
  flags ||= '-DFOLLY_MOBILE=1 -DFOLLY_USE_LIBCPP=1 -DFOLLY_CFG_NO_COROUTINES=1 -Wno-comma -Wno-shorten-64-to-32 -std=c++20'

  renamed = 0
  project.files.each do |file_ref|
    basename = file_ref.path.to_s
    next unless COLLIDING.include?(basename) || basename.start_with?('rnscreens_')

    begin
      group_dir = file_ref.real_path.dirname.to_s
    rescue StandardError
      next
    end
    next unless group_dir.include?('/react/renderer/components/rnscreens')

    original_name = basename.start_with?('rnscreens_') ? basename.sub(/^rnscreens_/, '') : basename
    next unless COLLIDING.include?(original_name)

    original_path = File.join(group_dir, original_name)
    next unless File.exist?(original_path)

    unique_name = "rnscreens_#{original_name}"
    unique_path = File.join(group_dir, unique_name)
    FileUtils.cp(original_path, unique_path)

    file_ref.path = unique_name
    file_ref.name = unique_name

    already = sources_phase.files.any? { |bf| bf.file_ref == file_ref }
    unless already
      build_file = project.new(Xcodeproj::Project::Object::PBXBuildFile)
      build_file.file_ref = file_ref
      build_file.settings = { 'COMPILER_FLAGS' => flags }
      sources_phase.files << build_file
      Pod::UI.puts "[fix-react-codegen] + Sources #{unique_name}"
    end

    renamed += 1
    Pod::UI.puts "[fix-react-codegen] copied #{original_name} → #{unique_name}"
  end

  if renamed > 0
    project.save
    Pod::UI.puts "[fix-react-codegen] uniquified #{renamed} source(s)"
  else
    Pod::UI.puts '[fix-react-codegen] no colliding rnscreens sources found'
  end
end
