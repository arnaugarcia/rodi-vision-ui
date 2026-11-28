# Xcode / Expo skip Compile Sources that share a basename. ReactCodegen then
# loses rnscreens Props.o → undefined RNSScreenProps at link time.
#
# Copy rnscreens colliding *.cpp to unique basenames and attach a dedicated
# PBXBuildFile for each copy.

require 'fileutils'

COLLIDING = %w[
  Props.cpp
  ShadowNodes.cpp
  States.cpp
  EventEmitters.cpp
  ComponentDescriptors.cpp
].freeze

def each_group(group, &block)
  block.call(group)
  group.groups.each { |child| each_group(child, &block) }
end

def fix_react_codegen_sources!(installer)
  project = installer.pods_project
  target = project.targets.find { |t| t.name == 'ReactCodegen' }
  log = lambda do |msg|
    if defined?(Pod::UI)
      Pod::UI.puts msg
    else
      puts msg
    end
  end

  unless target
    log.call('[fix-react-codegen] ReactCodegen target not found — skip')
    return
  end

  sources_phase = target.source_build_phase
  flags = nil
  sources_phase.files.each do |bf|
    next unless bf.file_ref&.path.to_s.end_with?('.cpp')
    settings = bf.settings
    next unless settings.is_a?(Hash) && settings['COMPILER_FLAGS']
    flags = settings['COMPILER_FLAGS']
    break
  end
  flags ||= '-DFOLLY_MOBILE=1 -DFOLLY_USE_LIBCPP=1 -DFOLLY_CFG_NO_COROUTINES=1 -Wno-comma -Wno-shorten-64-to-32 -std=c++20'

  seen = {}
  sources_phase.files.reject! do |bf|
    uuid = bf.uuid
    if seen[uuid]
      true
    else
      seen[uuid] = true
      false
    end
  end

  # Prefer ReactCodegen output over react-native-screens' hand-written C++ —
  # both groups end with .../react/renderer/components/rnscreens.
  candidates = []
  each_group(project.main_group) do |group|
    begin
      path = group.real_path.to_s
    rescue StandardError
      next
    end
    next unless path.end_with?('/react/renderer/components/rnscreens')
    candidates << [group, path]
  end

  rnscreens_group, group_dir = candidates.find do |_group, path|
    path.include?('/ReactCodegen/') && File.exist?(File.join(path, 'EventEmitters.cpp'))
  end
  rnscreens_group, group_dir = candidates.find do |_group, path|
    File.exist?(File.join(path, 'EventEmitters.cpp'))
  end if rnscreens_group.nil?

  unless rnscreens_group
    log.call('[fix-react-codegen] codegen rnscreens group not found — skip')
    return
  end

  log.call("[fix-react-codegen] rnscreens dir=#{group_dir}")
  added = 0

  COLLIDING.each do |original_name|
    original_path = File.join(group_dir, original_name)
    unless File.exist?(original_path)
      log.call("[fix-react-codegen] missing #{original_path}")
      next
    end

    unique_name = "rnscreens_#{original_name}"
    unique_path = File.join(group_dir, unique_name)
    FileUtils.cp(original_path, unique_path)

    file_ref = rnscreens_group.files.find { |f| f.path.to_s == unique_name }
    unless file_ref
      file_ref = rnscreens_group.new_file(unique_path)
      file_ref.name = unique_name
      file_ref.path = unique_name
    end

    already = sources_phase.files.any? { |bf| bf.file_ref == file_ref }
    if already
      log.call("[fix-react-codegen] already in Sources #{unique_name}")
      next
    end

    build_file = project.new(Xcodeproj::Project::Object::PBXBuildFile)
    build_file.file_ref = file_ref
    build_file.settings = { 'COMPILER_FLAGS' => flags }
    sources_phase.files << build_file
    added += 1
    log.call("[fix-react-codegen] + Sources #{unique_name}")
  end

  project.save
  log.call("[fix-react-codegen] ensured #{added} uniquified source(s)")
end
